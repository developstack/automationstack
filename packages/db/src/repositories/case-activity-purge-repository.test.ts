import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import { purgeExpiredCaseActivities } from "./case-activity-purge-repository";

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

const PROJECT = "60000000-0000-4000-8000-000000000001";

function memoryDb(): PGlite {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client;
}

beforeAll(async () => {
	await migrateAll(memoryDb());
	await memoryDb().query("INSERT INTO projects (id, name) VALUES ($1, 'p')", [
		PROJECT,
	]);
}, 60_000);

afterAll(async () => {
	await memoryDb().close();
});

it("keeps updates for 7 days and deletions for 90 days, and removes all created records", async () => {
	await memoryDb().query(
		`INSERT INTO case_activities (action, case_id, case_name, module_id, project_id, version, created_at)
		SELECT action::case_activity_action, gen_random_uuid(), action || ' ' || days, gen_random_uuid(), $1, 1,
			now() - days * interval '1 day'
		FROM (VALUES ('created', 0), ('updated', 6), ('updated', 8), ('deleted', 8), ('deleted', 89), ('deleted', 91)) AS seed(action, days)`,
		[PROJECT]
	);
	expect(await purgeExpiredCaseActivities()).toBe(3);
	const { rows } = await memoryDb().query<{ case_name: string }>(
		"SELECT case_name FROM case_activities ORDER BY created_at"
	);
	expect(rows.map((row) => row.case_name)).toEqual([
		"deleted 89",
		"deleted 8",
		"updated 6",
	]);
	expect(await purgeExpiredCaseActivities()).toBe(0);
});
