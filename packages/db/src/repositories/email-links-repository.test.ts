import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import {
	findPasswordResetUser,
	resetPasswordWithToken,
	savePasswordResetToken,
} from "./password-reset-repository";
import {
	acceptInvitation,
	createInvitation,
	findUsableInvitation,
	listInvitations,
	renewInvitation,
} from "./user-invitations-repository";
import {
	getUserByEmail,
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
		"INSERT INTO users (id, username, email, password_hash) VALUES ($1, 'alice', 'alice@example.com', 'old')",
		[ALICE]
	);
}, 60_000);

afterAll(async () => {
	await memoryDb().close();
});

function invite(name: string, hours = 1) {
	return createInvitation({
		email: `${name}@example.com`,
		expiresAt: fromNow(hours),
		invitedBy: ALICE,
		role: "admin",
		tokenHash: `hash-${name}`,
	});
}

const accept = (name: string, username: string) =>
	acceptInvitation({
		passwordHash: "new",
		tokenHash: `hash-${name}`,
		username,
	});

describe("邀请", () => {
	it("用户名被占用时保留邀请；接受后创建账号，邀请只能用一次", async () => {
		await invite("bob");
		expect((await listInvitations())[0]?.invitedByUsername).toBe("alice");
		await expect(accept("bob", "alice")).resolves.toEqual({
			kind: "username-taken",
		});
		await expect(accept("bob", "bob")).resolves.toMatchObject({
			kind: "accepted",
			user: { email: "bob@example.com", role: "admin", username: "bob" },
		});
		await expect(accept("bob", "bob2")).resolves.toEqual({ kind: "invalid" });
	});

	it("一个邮箱最多一个邀请；邮箱已有账号时不能接受", async () => {
		await invite("alice");
		expect(await invite("alice")).toBeNull();
		await expect(accept("alice", "alice2")).resolves.toEqual({
			kind: "email-taken",
		});
	});

	it("过期的邀请不能使用；重发后新链接有效，旧链接无效", async () => {
		const invitation = await invite("carol", -1);
		expect(await findUsableInvitation("hash-carol")).toBeNull();
		await expect(accept("carol", "carol")).resolves.toEqual({
			kind: "invalid",
		});
		await renewInvitation(invitation?.id ?? "", {
			expiresAt: fromNow(1),
			tokenHash: "hash-carol-2",
		});
		expect(await findUsableInvitation("hash-carol")).toBeNull();
		expect(await findUsableInvitation("hash-carol-2")).not.toBeNull();
	});
});

describe("重置密码的链接", () => {
	const save = (
		tokenHash: string,
		options: { cooldown?: Date; hours?: number } = {}
	) =>
		savePasswordResetToken({
			cooldownStart: options.cooldown ?? fromNow(1),
			createdAt: new Date(),
			expiresAt: fromNow(options.hours ?? 1),
			tokenHash,
			userId: ALICE,
		});

	it("冷却时间内不替换旧链接，之后替换", async () => {
		expect(await save("r1")).toBe(true);
		expect(await save("r2", { cooldown: fromNow(-1) })).toBe(false);
		expect((await findPasswordResetUser("r1"))?.username).toBe("alice");
		expect(await save("r2")).toBe(true);
		expect(await findPasswordResetUser("r1")).toBeNull();
	});

	it("写入新密码，让旧会话失效，并且只能用一次", async () => {
		await save("once");
		const input = { passwordHash: "new", tokenHash: "once" };
		const user = await resetPasswordWithToken(input);
		expect(user?.passwordHash).toBe("new");
		expect(user?.sessionsValidAfter).toBeInstanceOf(Date);
		expect(await resetPasswordWithToken(input)).toBeNull();
	});

	it("链接过期、修改邮箱或停用账号后不能使用", async () => {
		await save("expired", { hours: -1 });
		expect(await findPasswordResetUser("expired")).toBeNull();

		await save("old-email");
		await updateUserEmail(ALICE, "alice@new.example.com");
		expect((await getUserByEmail("alice@new.example.com"))?.id).toBe(ALICE);
		expect(await findPasswordResetUser("old-email")).toBeNull();

		await save("disabled");
		await setUserDisabled(ALICE, true);
		expect(
			await resetPasswordWithToken({ passwordHash: "x", tokenHash: "disabled" })
		).toBeNull();
	});
});
