import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";

import { migrateFrom, migrateUpTo } from "./migration-harness";

const TAG = "0036_tester_and_developer_roles";
const db = new PGlite();

beforeAll(async () => {
	await migrateUpTo(db, TAG);
	await db.query(
		"INSERT INTO users (username, role) VALUES ('boss', 'admin'), ('alice', 'member')"
	);
	await db.query(
		"INSERT INTO user_invitations (email, role, token_hash, expires_at) VALUES ('new@example.com', 'member', 'h', now())"
	);
	await migrateFrom(db, TAG);
}, 60_000);

afterAll(async () => {
	await db.close();
});

it("普通用户和没有接受的邀请成为测试，管理员不变，新用户默认是测试", async () => {
	await db.query("INSERT INTO users (username) VALUES ('carol')");
	await db.query(
		"INSERT INTO users (username, role) VALUES ('dave', 'developer')"
	);
	const users = await db.query(
		"SELECT username, role::text FROM users ORDER BY username"
	);
	expect(users.rows).toEqual([
		{ role: "tester", username: "alice" },
		{ role: "admin", username: "boss" },
		{ role: "tester", username: "carol" },
		{ role: "developer", username: "dave" },
	]);
	const invitations = await db.query("SELECT role::text FROM user_invitations");
	expect(invitations.rows).toEqual([{ role: "tester" }]);
});
