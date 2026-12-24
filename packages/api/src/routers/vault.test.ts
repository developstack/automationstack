import type { VaultEntry } from "@automationstack/db/schema/vault-entries";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetLoginRateLimitState } from "../lib/login-rate-limit";
import { callContext, testUser } from "../test-fixtures";
import { vaultRouter } from "./vault";

const mocks = vi.hoisted(() => ({
	create: vi.fn(),
	env: {} as Record<string, string | undefined>,
	get: vi.fn(),
	isProjectMember: vi.fn(),
	list: vi.fn(),
	remove: vi.fn(),
	update: vi.fn(),
}));

vi.mock("@automationstack/env/server", () => ({ env: mocks.env }));
vi.mock("@automationstack/db/repositories/project-members-repository", () => ({
	isProjectMember: mocks.isProjectMember,
}));
vi.mock("@automationstack/db/repositories/vault-entries-repository", () => ({
	createVaultEntry: mocks.create,
	getVaultEntry: mocks.get,
	listVaultEntries: mocks.list,
	removeVaultEntry: mocks.remove,
	updateVaultEntry: mocks.update,
}));
vi.mock("@automationstack/db/password", () => ({
	MAX_PASSWORD_LENGTH: 128,
	verifyPassword: (password: string, stored: string) =>
		Promise.resolve(stored === `hash:${password}`),
}));

const PROJECT_ID = "55555555-5555-4555-8555-555555555555";
const ENTRY_ID = "66666666-6666-4666-8666-666666666666";
const REF = { id: ENTRY_ID, projectId: PROJECT_ID };
const FIELDS = { description: null, name: "token", projectId: PROJECT_ID };
const user = testUser({ passwordHash: "hash:right", role: "member" });

type Procedure = keyof typeof vaultRouter;

function run(procedure: Procedure, input: object, viewer = user) {
	return call(vaultRouter[procedure] as never, input as never, {
		context: callContext(viewer) as never,
		path: ["vault", procedure],
	}) as Promise<unknown>;
}

/** 用真实的加密新建一个隐藏条目，返回数据库中的行。 */
async function maskedEntry(value: string): Promise<VaultEntry> {
	await run("create", { ...FIELDS, type: "masked", value });
	return { ...REF, ...mocks.create.mock.calls.at(-1)?.[0] };
}

const PLAIN_ENTRY = { ...REF, type: "plain", value: "old", valueCipher: null };

beforeEach(() => {
	vi.clearAllMocks();
	resetLoginRateLimitState();
	mocks.env.SECRET_ENCRYPTION_KEY =
		"U0t6cb4rxrzmt9qa9Po0Txv+IoE5wZ/3ZBYkt7TBbxo=";
	mocks.isProjectMember.mockResolvedValue(true);
	mocks.create.mockResolvedValue({ id: ENTRY_ID, kind: "ok" });
	mocks.update.mockResolvedValue({ id: ENTRY_ID, kind: "ok" });
});

describe("vault 的权限", () => {
	it.each<[Procedure, object]>([
		["create", { ...FIELDS, type: "plain", value: "v" }],
		["list", { projectId: PROJECT_ID }],
		["remove", REF],
		["reveal", { ...REF, password: "right" }],
		["update", { ...FIELDS, id: ENTRY_ID, type: "plain" }],
	])("%s：不是项目成员时 FORBIDDEN，不读写条目", async (procedure, input) => {
		mocks.isProjectMember.mockResolvedValue(false);
		await expect(run(procedure, input)).rejects.toMatchObject({
			code: "FORBIDDEN",
		});
		for (const access of [mocks.create, mocks.get, mocks.list, mocks.remove]) {
			expect(access).not.toHaveBeenCalled();
		}
	});
});

describe("保存条目", () => {
	it("明文直接保存；隐藏的值只保存密文", async () => {
		await run("create", { ...FIELDS, type: "plain", value: "v" });
		expect(mocks.create).toHaveBeenCalledWith(
			expect.objectContaining({ value: "v", valueCipher: null })
		);
		const entry = await maskedEntry("top-secret");
		expect(entry.value).toBeNull();
		expect(entry.valueCipher).toEqual(expect.any(String));
		expect(entry.valueCipher).not.toContain("top-secret");
	});

	it("没有主密钥：不能保存隐藏的值", async () => {
		mocks.env.SECRET_ENCRYPTION_KEY = undefined;
		await expect(maskedEntry("x")).rejects.toMatchObject({
			code: "PRECONDITION_FAILED",
		});
		expect(mocks.create).not.toHaveBeenCalled();
	});

	it("名称重复：CONFLICT", async () => {
		mocks.create.mockResolvedValue({ kind: "name-taken" });
		await expect(
			run("create", { ...FIELDS, type: "plain", value: "v" })
		).rejects.toMatchObject({ code: "CONFLICT" });
	});

	it("修改时没有填写值：保留原来的密文", async () => {
		const entry = await maskedEntry("keep");
		mocks.get.mockResolvedValue(entry);
		await run("update", { ...FIELDS, id: ENTRY_ID, type: "masked" });
		expect(mocks.update).toHaveBeenCalledWith(
			expect.objectContaining({ value: null, valueCipher: entry.valueCipher })
		);
	});

	it("明文改为隐藏：加密原来的值", async () => {
		mocks.get.mockResolvedValue(PLAIN_ENTRY);
		await run("update", { ...FIELDS, id: ENTRY_ID, type: "masked" });
		expect(mocks.update).toHaveBeenCalledWith(
			expect.objectContaining({ value: null, valueCipher: expect.any(String) })
		);
	});

	it("隐藏改为明文：没有新的值时拒绝，不泄露原来的值", async () => {
		mocks.get.mockResolvedValue(await maskedEntry("top-secret"));
		await expect(
			run("update", { ...FIELDS, id: ENTRY_ID, type: "plain" })
		).rejects.toMatchObject({ code: "BAD_REQUEST" });
		expect(mocks.update).not.toHaveBeenCalled();
	});
});

describe("reveal：输入登录密码后读取隐藏的值", () => {
	const reveal = (password: string, viewer = user) =>
		run("reveal", { ...REF, password }, viewer);

	it("密码正确：返回原来的值", async () => {
		mocks.get.mockResolvedValue(await maskedEntry("top-secret"));
		await expect(reveal("right")).resolves.toEqual({ value: "top-secret" });
		expect(mocks.get).toHaveBeenCalledWith(expect.objectContaining(REF));
	});

	it("密码错误或账号没有密码：BAD_REQUEST，不读取条目", async () => {
		await expect(reveal("wrong")).rejects.toMatchObject({
			code: "BAD_REQUEST",
			message: "密码错误",
		});
		await expect(
			reveal("right", testUser({ passwordHash: null }))
		).rejects.toMatchObject({ code: "BAD_REQUEST" });
		expect(mocks.get).not.toHaveBeenCalled();
	});

	it("连续输错后限流，正确的密码也要等待", async () => {
		const codes: string[] = [];
		for (const password of ["a", "b", "c", "d", "e", "right"]) {
			// biome-ignore lint/performance/noAwaitInLoops: 必须按顺序输错
			await reveal(password).catch((error) => codes.push(error.code));
		}
		expect(codes.at(-1)).toBe("TOO_MANY_REQUESTS");
		expect(mocks.get).not.toHaveBeenCalled();
	});

	it("主密钥更换后不能解密：PRECONDITION_FAILED", async () => {
		mocks.get.mockResolvedValue(await maskedEntry("top-secret"));
		mocks.env.SECRET_ENCRYPTION_KEY = undefined;
		await expect(reveal("right")).rejects.toMatchObject({
			code: "PRECONDITION_FAILED",
		});
	});
});
