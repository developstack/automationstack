import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import {
	createTestRun,
	createTestRunFromFailed,
} from "./test-run-mutations-repository";
import { listTestRuns } from "./test-runs-repository";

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

const PROJECT = "62000000-0000-4000-8000-000000000001";
const MODULE = "62000000-0000-4000-8000-000000000002";
const CASE_IDS = [
	"62000000-0000-4000-8000-000000000011",
	"62000000-0000-4000-8000-000000000012",
];
/** 创建者是管理员，没有加入项目。 */
const ADMIN = "62000000-0000-4000-8000-000000000021";
const MEMBER = "62000000-0000-4000-8000-000000000022";
const DISABLED_MEMBER = "62000000-0000-4000-8000-000000000023";
const OUTSIDER = "62000000-0000-4000-8000-000000000024";

const byText = (a: string, b: string) => a.localeCompare(b);

function memoryDb(): PGlite {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client;
}

const create = (name: string, assigneeId?: string) =>
	createTestRun({
		assigneeId,
		caseIds: CASE_IDS,
		createdBy: ADMIN,
		name,
		projectId: PROJECT,
	});

async function assigneesOf(runId: string): Promise<(string | null)[]> {
	const { rows } = await memoryDb().query<{ assignee_id: string | null }>(
		"SELECT assignee_id FROM test_run_cases WHERE run_id = $1 ORDER BY sort_order",
		[runId]
	);
	return rows.map((row) => row.assignee_id);
}

function createdRunId(result: Awaited<ReturnType<typeof create>>): string {
	if (result.kind !== "created") {
		throw new Error(`没有创建测试任务：${result.kind}`);
	}
	return result.run.id;
}

beforeAll(async () => {
	const client = memoryDb();
	await migrateAll(client);
	await client.query("INSERT INTO projects (id, name) VALUES ($1, 'p')", [
		PROJECT,
	]);
	await client.query(
		"INSERT INTO modules (id, project_id, name) VALUES ($1, $2, 'm')",
		[MODULE, PROJECT]
	);
	await client.query(
		`INSERT INTO test_cases (id, project_id, module_id, name)
		VALUES ($1, $3, $4, 'a'), ($2, $3, $4, 'b')`,
		[...CASE_IDS, PROJECT, MODULE]
	);
	await client.query(
		`INSERT INTO users (id, username, role, password_hash, disabled_at) VALUES
			($1, 'root', 'admin', 'x', NULL),
			($2, 'alice', 'member', 'x', NULL),
			($3, 'bob', 'member', 'x', now()),
			($4, 'carol', 'member', 'x', NULL)`,
		[ADMIN, MEMBER, DISABLED_MEMBER, OUTSIDER]
	);
	await client.query(
		"INSERT INTO project_members (project_id, user_id) VALUES ($1, $2), ($1, $3)",
		[PROJECT, MEMBER, DISABLED_MEMBER]
	);
	createdRunId(await create("范围：给成员", MEMBER));
	createdRunId(await create("范围：给自己"));
});

afterAll(async () => {
	await memoryDb().close();
});

it.each([
	["没有选：指派给创建者", undefined, ADMIN],
	["选自己：管理员没有加入项目也可以", ADMIN, ADMIN],
	["选项目成员：指派给这个成员", MEMBER, MEMBER],
])("%s，全部用例的指派人相同", async (name, assigneeId, expected) => {
	const runId = createdRunId(await create(name, assigneeId));
	expect(await assigneesOf(runId)).toEqual([expected, expected]);
});

it.each([
	["不是项目成员", OUTSIDER],
	["账号已停用", DISABLED_MEMBER],
])("%s：不能指派，不创建测试任务", async (name, assigneeId) => {
	expect(await create(name, assigneeId)).toEqual({ kind: "invalid-assignee" });
	expect(await listTestRuns(PROJECT, { keyword: name })).toMatchObject({
		total: 0,
	});
});

it("从失败用例创建：指派给选择的成员", async () => {
	const sourceRunId = createdRunId(await create("源任务"));
	await memoryDb().query(
		"UPDATE test_run_cases SET result = 'failed' WHERE run_id = $1 AND case_id = $2",
		[sourceRunId, CASE_IDS[0]]
	);
	const retest = await createTestRunFromFailed({
		assigneeId: MEMBER,
		createdBy: ADMIN,
		name: "重测",
		sourceRunId,
	});
	expect(retest.kind).toBe("created");
	if (retest.kind === "created") {
		expect(await assigneesOf(retest.run.id)).toEqual([MEMBER]);
	}
});

it.each([
	["assigned", MEMBER, ["范围：给成员"]],
	["created", MEMBER, []],
	["related", MEMBER, ["范围：给成员"]],
	["assigned", ADMIN, ["范围：给自己"]],
	["related", ADMIN, ["范围：给自己", "范围：给成员"]],
] as const)("范围 %s，用户 %s：列出 %j", async (scope, userId, expected) => {
	const { items, total } = await listTestRuns(PROJECT, {
		involving: { scope, userId },
		keyword: "范围：",
	});
	expect(items.map((item) => item.run.name).sort(byText)).toEqual(
		[...expected].sort(byText)
	);
	expect(total).toBe(expected.length);
});

it("列表中的指派人不重复、按用户名排序，没有指派时为空，用例数不变", async () => {
	const runId = createdRunId(await create("列表"));
	const listed = async () =>
		(await listTestRuns(PROJECT, { keyword: "列表" })).items[0];
	expect(await listed()).toMatchObject({
		assigneeNames: ["root"],
		counts: { total: 2 },
	});

	await memoryDb().query(
		"UPDATE test_run_cases SET assignee_id = $1 WHERE run_id = $2 AND case_id = $3",
		[MEMBER, runId, CASE_IDS[1]]
	);
	expect(await listed()).toMatchObject({
		assigneeNames: ["alice", "root"],
		counts: { total: 2 },
	});

	await memoryDb().query(
		"UPDATE test_run_cases SET assignee_id = NULL WHERE run_id = $1",
		[runId]
	);
	expect(await listed()).toMatchObject({ assigneeNames: [] });
});
