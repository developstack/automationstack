import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import {
	addCasesToRun,
	assignAllRunCases,
	assignRunCases,
} from "./test-run-cases-repository";
import { getTestRunDetail } from "./test-run-detail-repository";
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

describe("把测试任务中的用例指派给其他人", () => {
	async function assignFirst(name: string, assigneeId: string | null) {
		const runId = createdRunId(await create(name));
		const before = await getTestRunDetail(runId);
		const runCaseId = before?.cases[0]?.runCase.id ?? "";
		const { kind } = await assignRunCases({
			actorId: ADMIN,
			assigneeId,
			runCaseIds: [runCaseId],
			runId,
		});
		const after = await getTestRunDetail(runId);
		return {
			kind,
			names: after?.cases.map((item) => item.assignee?.username ?? null),
		};
	}

	it.each([
		["项目成员", MEMBER, "ok", ["alice", "root"]],
		["管理员自己，没有加入项目", ADMIN, "ok", ["root", "root"]],
		["取消指派", null, "ok", [null, "root"]],
		["不是项目成员", OUTSIDER, "invalid-assignee", ["root", "root"]],
		["账号已停用", DISABLED_MEMBER, "invalid-assignee", ["root", "root"]],
	])("%s", async (name, assigneeId, kind, names) => {
		expect(await assignFirst(`指派：${name}`, assigneeId)).toEqual({
			kind,
			names,
		});
	});
});

describe("后来追加的用例默认指派给创建者", () => {
	it.each([
		["管理员", ADMIN, ADMIN],
		["项目成员", MEMBER, MEMBER],
		["创建者已停用：保持未指派", DISABLED_MEMBER, null],
		["创建者不再是项目成员：保持未指派", OUTSIDER, null],
		["没有创建者：保持未指派", null, null],
	])("%s", async (_name, createdBy, expected) => {
		const runId = createdRunId(
			await createTestRun({
				caseIds: CASE_IDS.slice(0, 1),
				createdBy,
				name: "追加",
				projectId: PROJECT,
			})
		);
		await addCasesToRun({
			actorId: MEMBER,
			caseIds: CASE_IDS.slice(1),
			runId,
		});
		expect((await assigneesOf(runId))[1]).toBe(expected);
	});
});

describe("把整个测试任务指派给一个人", () => {
	it.each([
		["项目成员", MEMBER, "ok", [MEMBER, MEMBER], { done: 1, total: 2 }],
		[
			"不是项目成员",
			OUTSIDER,
			"invalid-assignee",
			[ADMIN, ADMIN],
			{ done: 0, total: 0 },
		],
	])("%s", async (name, assigneeId, kind, assignees, mine) => {
		const runName = `整个任务：${name}`;
		const runId = createdRunId(await create(runName));
		await memoryDb().query(
			"UPDATE test_run_cases SET result = 'passed' WHERE run_id = $1 AND case_id = $2",
			[runId, CASE_IDS[0]]
		);
		const result = await assignAllRunCases({
			actorId: ADMIN,
			assigneeId,
			runId,
		});
		expect(result.kind).toBe(kind);
		expect(await assigneesOf(runId)).toEqual(assignees);
		const { items } = await listTestRuns(PROJECT, {
			keyword: runName,
			viewerId: MEMBER,
		});
		expect(items[0]?.mine).toEqual(mine);
	});

	it("已提交的测试任务不能指派", async () => {
		const runId = createdRunId(await create("整个任务：已提交"));
		await memoryDb().query(
			"UPDATE test_runs SET status = 'submitted', submitted_at = now() WHERE id = $1",
			[runId]
		);
		const { kind } = await assignAllRunCases({
			actorId: ADMIN,
			assigneeId: MEMBER,
			runId,
		});
		expect(kind).not.toBe("ok");
		expect(await assigneesOf(runId)).toEqual([ADMIN, ADMIN]);
	});
});
