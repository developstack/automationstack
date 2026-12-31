import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { migrateFrom, migrateUpTo } from "../migration-harness";
import {
	createProjectWithCreator,
	listProjectsByMember,
} from "./project-members-repository";
import { listProjects } from "./projects-repository";

// 仓库使用 ../index 的连接池。测试中换成内存数据库（PGlite）。
const memory = vi.hoisted(() => ({ client: null as PGlite | null }));

vi.mock("../index", async () => {
	const { PGlite: MemoryPostgres } = await import("@electric-sql/pglite");
	const { drizzle } = await import("drizzle-orm/pglite");
	const schema = await import("../schema");
	const client = new MemoryPostgres();
	memory.client = client;
	return { db: drizzle({ client, schema }) };
});

const MIGRATION = "0033_project_creator";
const ALICE = "71000000-0000-4000-8000-0000000000a1";
const BOB = "71000000-0000-4000-8000-0000000000b1";
const OLD_PROJECT = "71000000-0000-4000-8000-000000000001";
const SEED_PROJECT = "71000000-0000-4000-8000-000000000002";

function memoryDb(): PGlite {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client;
}

beforeAll(async () => {
	const db = memoryDb();
	await migrateUpTo(db, MIGRATION);
	// 旧项目：创建人的成员记录与项目在同一个事务中写入，时间相同；Bob 后来才加入
	await db.exec(`
		INSERT INTO users (id, username) VALUES ('${ALICE}', 'alice'), ('${BOB}', 'bob');
		INSERT INTO projects (id, name, created_at) VALUES
			('${OLD_PROJECT}', '旧项目', '2026-01-01T00:00:00Z'),
			('${SEED_PROJECT}', '导入的项目', '2026-01-02T00:00:00Z');
		INSERT INTO project_members (project_id, user_id, created_at) VALUES
			('${OLD_PROJECT}', '${BOB}', '2026-01-03T00:00:00Z'),
			('${OLD_PROJECT}', '${ALICE}', '2026-01-01T00:00:00Z'),
			('${SEED_PROJECT}', '${BOB}', '2026-01-03T00:00:00Z');
	`);
	// 仓库的查询使用最新的表结构，所以也执行后面的迁移
	await migrateFrom(db, MIGRATION);
}, 60_000);

afterAll(async () => {
	await memoryDb().close();
});

it("迁移为旧项目补上创建人；不能确定创建人时留空", async () => {
	expect(await listProjects(ALICE)).toMatchObject([
		{ caseCount: 0, createdByUsername: "alice", memberCount: 2 },
		{ caseCount: 0, createdByUsername: null, memberCount: 1 },
	]);
});

it("新项目记录创建人；非管理员只看到自己加入的项目", async () => {
	const created = await createProjectWithCreator({ name: "新项目" }, ALICE);
	await memoryDb().query(
		`WITH module AS (
			INSERT INTO modules (project_id, name) VALUES ($1, 'm') RETURNING id
		)
		INSERT INTO test_cases (project_id, module_id, name, deleted_at)
		SELECT $1, module.id, item.name, item.deleted_at::timestamptz
		FROM module, (VALUES ('保留', NULL), ('已删除', '2026-01-01')) AS item (name, deleted_at)`,
		[created.id]
	);
	const mine = await listProjectsByMember(ALICE);
	expect(mine.map((project) => project.name)).toEqual(["旧项目", "新项目"]);
	expect(mine[1]).toMatchObject({
		caseCount: 1,
		createdBy: ALICE,
		createdByUsername: "alice",
		memberCount: 1,
	});
});

it("待我测试的数量：只计算评审完成、指派给自己、未测的用例", async () => {
	await memoryDb().exec(`
		WITH run AS (
			INSERT INTO test_runs (project_id, name, status)
			SELECT '${SEED_PROJECT}', status::text, status
			FROM unnest(ARRAY['pending_review', 'ready', 'in_progress', 'voided']::test_run_status[]) AS status
			RETURNING id
		), module AS (
			INSERT INTO modules (project_id, name) VALUES ('${SEED_PROJECT}', 'm') RETURNING id
		), item AS (
			INSERT INTO test_cases (project_id, module_id, name)
			SELECT '${SEED_PROJECT}', module.id, name FROM module, unnest(ARRAY['a', 'b', 'c']) AS name
			RETURNING id, module_id, name
		)
		INSERT INTO test_run_cases (run_id, case_id, module_id, assignee_id, result)
		SELECT run.id, item.id, item.module_id,
			CASE item.name WHEN 'c' THEN '${ALICE}'::uuid ELSE '${BOB}'::uuid END,
			CASE item.name WHEN 'b' THEN 'passed' ELSE 'untested' END::test_run_case_result
		FROM run, item;
	`);
	const [project] = await listProjectsByMember(BOB).then((items) =>
		items.filter((item) => item.id === SEED_PROJECT)
	);
	expect(project?.myUntestedCount).toBe(2);
	const others = await listProjects(ALICE);
	expect(others.map((item) => [item.name, item.myUntestedCount])).toEqual([
		["旧项目", 0],
		["导入的项目", 2],
		["新项目", 0],
	]);
});
