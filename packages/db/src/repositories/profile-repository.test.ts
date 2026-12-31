import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import {
	confirmEmailChange,
	deleteEmailChangeRequest,
	deleteUserAvatar,
	findEmailChangeRequest,
	getUserAvatar,
	saveEmailChangeRequest,
	saveUserAvatar,
	updateUsername,
} from "./profile-repository";
import {
	createInvitation,
	listInvitations,
} from "./user-invitations-repository";
import {
	getUserById,
	setUserDisabled,
	updateUserEmail,
} from "./users-repository";

// 仓库使用 ../index 的连接池。测试中换成内存数据库（PGlite），执行仓库中的全部迁移。
const memory = vi.hoisted(() => ({ client: null as PGlite | null }));

vi.mock("../index", async () => {
	const { PGlite: MemoryPostgres } = await import("@electric-sql/pglite");
	const { drizzle } = await import("drizzle-orm/pglite");
	const schema = await import("../schema");
	const client = new MemoryPostgres();
	memory.client = client;
	return { db: drizzle({ client, schema }) };
});

const ALICE = "70000000-0000-4000-8000-0000000000a1";
const BOB = "70000000-0000-4000-8000-0000000000b1";
const HOUR_MS = 3_600_000;
const fromNow = (hours: number) => new Date(Date.now() + hours * HOUR_MS);

function memoryDb(): PGlite {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client;
}

beforeAll(async () => {
	await migrateAll(memoryDb());
	await memoryDb().query(
		"INSERT INTO users (id, username, email) VALUES ($1, 'alice', NULL), ($2, 'bob', 'bob@example.com')",
		[ALICE, BOB]
	);
}, 60_000);

afterAll(async () => {
	await memoryDb().close();
});

it("修改用户名；不能使用别人的用户名，可以保存自己的", async () => {
	await expect(updateUsername(ALICE, "bob")).resolves.toEqual({
		kind: "username-taken",
	});
	await expect(updateUsername(ALICE, "alice2")).resolves.toMatchObject({
		kind: "ok",
		user: { username: "alice2" },
	});
	await expect(updateUsername(ALICE, "alice2")).resolves.toMatchObject({
		kind: "ok",
	});
});

it("更换头像时 id 改变，旧头像删除；可以恢复默认头像", async () => {
	const save = (data: string) =>
		saveUserAvatar({ contentType: "image/png", data, userId: ALICE });
	const first = await save("AAAA");
	const second = await save("BBBB");
	expect((await getUserById(ALICE))?.avatarId).toBe(second);
	expect(await getUserAvatar(first)).toBeNull();
	expect(await getUserAvatar(second)).toEqual({
		contentType: "image/png",
		data: "BBBB",
	});
	await deleteUserAvatar(ALICE);
	expect((await getUserById(ALICE))?.avatarId).toBeNull();
	expect(await getUserAvatar(second)).toBeNull();
});

describe("验证新邮箱", () => {
	const save = (
		tokenHash: string,
		options: { cooldown?: Date; email?: string; hours?: number } = {}
	) =>
		saveEmailChangeRequest({
			cooldownStart: options.cooldown ?? fromNow(1),
			createdAt: new Date(),
			email: options.email ?? "alice@example.com",
			expiresAt: fromNow(options.hours ?? 1),
			tokenHash,
			userId: ALICE,
		});

	it("冷却时间内不替换旧链接；邮件没有发出时可以删除", async () => {
		expect(await save("t1")).toBe(true);
		expect(await save("t2", { cooldown: fromNow(-1) })).toBe(false);
		expect(await findEmailChangeRequest("t1")).toEqual({
			email: "alice@example.com",
			username: "alice2",
		});
		await deleteEmailChangeRequest("t1");
		expect(await findEmailChangeRequest("t1")).toBeNull();
	});

	it("确认后写入邮箱，并删除发到这个邮箱的邀请；链接只能用一次", async () => {
		await createInvitation({
			email: "alice@example.com",
			expiresAt: fromNow(1),
			invitedBy: BOB,
			role: "tester",
			tokenHash: "invite",
		});
		await save("ok");
		await expect(confirmEmailChange("ok")).resolves.toEqual({
			email: "alice@example.com",
			kind: "ok",
		});
		expect((await getUserById(ALICE))?.email).toBe("alice@example.com");
		expect(await listInvitations()).toEqual([]);
		await expect(confirmEmailChange("ok")).resolves.toEqual({
			kind: "invalid",
		});
	});

	it.each([
		["邮箱已有账号", { email: "bob@example.com" }, "email-taken"],
		["链接过期", { hours: -1 }, "invalid"],
	])("%s：不修改邮箱", async (_name, options, kind) => {
		await save("bad", options);
		await expect(confirmEmailChange("bad")).resolves.toEqual({ kind });
		expect((await getUserById(ALICE))?.email).toBe("alice@example.com");
	});

	it("管理员修改邮箱或停用账号后，旧的验证链接不能使用", async () => {
		await save("stale", { email: "old@example.com" });
		await updateUserEmail(ALICE, "admin-set@example.com");
		expect(await findEmailChangeRequest("stale")).toBeNull();

		await save("disabled", { email: "new@example.com" });
		await setUserDisabled(ALICE, true);
		expect(await findEmailChangeRequest("disabled")).toBeNull();
		await expect(confirmEmailChange("disabled")).resolves.toEqual({
			kind: "invalid",
		});
	});
});
