import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import { listTestCases } from "./case-list-repository";
import {
	getLatestCaseExecution,
	listReferencingCases,
} from "./case-relations-repository";
import { searchCasesByName, searchTestCases } from "./case-search-repository";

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

const id = (n: number) =>
	`72000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PROJECT = id(1);
const OTHER_PROJECT = id(2);
const LOGIN = id(11);
const LOCKED = id(12);
const COUPON = id(13);
const DELETED = id(14);
const FOREIGN = id(15);

function memoryDb(): PGlite {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client;
}

const step = (text: string, expected: string) =>
	JSON.stringify([{ expected, id: "step-key", step: text }]);

beforeAll(async () => {
	const db = memoryDb();
	await migrateAll(db);
	await db.query(
		"INSERT INTO projects (id, name) VALUES ($1, '项目'), ($2, '别的项目')",
		[PROJECT, OTHER_PROJECT]
	);
	await db.query(
		"INSERT INTO modules (id, project_id, name) VALUES ($1, $3, '账号'), ($2, $4, '账号')",
		[id(3), id(4), PROJECT, OTHER_PROJECT]
	);
	const link = `先执行 [@登录](case:${LOGIN})`;
	const cases: [string, string, string, string | null, string, Date | null][] =
		[
			[LOGIN, PROJECT, "登录成功", null, step("输入密码", "进入首页"), null],
			[LOCKED, PROJECT, "账号锁定", link, step("连续输错", "锁定 50%"), null],
			[COUPON, PROJECT, "优惠券", "已登录", step(link, "显示折扣"), null],
			[DELETED, PROJECT, "删除的", link, "[]", new Date()],
			[FOREIGN, OTHER_PROJECT, "别的登录", link, "[]", null],
		];
	await Promise.all(
		cases.map(([caseId, projectId, name, preconditions, steps, deletedAt]) =>
			db.query(
				`INSERT INTO test_cases
				(id, project_id, module_id, name, preconditions, steps, deleted_at, updated_at)
				VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)`,
				[
					caseId,
					projectId,
					projectId === PROJECT ? id(3) : id(4),
					name,
					preconditions,
					steps,
					deletedAt,
					// 「登录成功」最早更新：名称匹配的用例仍然排在最前
					new Date(caseId === LOGIN ? "2026-01-01" : "2026-02-01"),
				]
			)
		)
	);
}, 60_000);

afterAll(async () => {
	await memoryDb().close();
});

describe("按名称和正文搜索用例", () => {
	it.each([
		["进入首页", [LOGIN]],
		["锁定 连续", [LOCKED]],
		["优惠券 折扣", [COUPON]],
		["优惠券 首页", []],
		["50%", [LOCKED]],
		["5_%", []],
		// 步骤的 JSON 键和步骤 id 不是正文
		["step-key", []],
		["expected", []],
	])("「%s」", async (keyword, expected) => {
		const input = { keyword, projectId: PROJECT };
		const hits = await searchTestCases(input);
		expect(hits.map((hit) => hit.id)).toEqual(expected);
		const list = await listTestCases(input);
		expect(list.items.map((item) => item.id)).toEqual(expected);
		expect(list.total).toBe(expected.length);
	});

	it("名称匹配的用例在前，不包含删除的和其他项目的用例", async () => {
		const input = { keyword: "登录", projectId: PROJECT };
		const hits = (await searchTestCases(input)).map((hit) => hit.id);
		expect(hits[0]).toBe(LOGIN);
		expect(new Set(hits)).toEqual(new Set([LOGIN, LOCKED, COUPON]));
		expect((await listTestCases(input)).items[0]?.id).toBe(LOGIN);
	});

	it("只有空格时不筛选", async () => {
		const list = await listTestCases({ keyword: "  ", projectId: PROJECT });
		expect(list.total).toBe(3);
	});

	it("选择要关联的用例时只搜索名称", async () => {
		const input = { keyword: "登录", projectId: PROJECT };
		expect(await searchCasesByName(input)).toMatchObject([{ id: LOGIN }]);
	});
});

it("被引用：前置条件和步骤中的链接都算，不包含删除的和其他项目的用例", async () => {
	const referencing = await listReferencingCases(PROJECT, LOGIN);
	expect(new Set(referencing.map((item) => item.id))).toEqual(
		new Set([LOCKED, COUPON])
	);
	expect(await listReferencingCases(PROJECT, COUPON)).toEqual([]);
});

it("最近执行：取最新的有结论的一次，不计入作废的测试任务和未测的用例", async () => {
	expect(await getLatestCaseExecution(LOGIN)).toBeNull();
	const db = memoryDb();
	const runs: [string, string, string, string, string | null][] = [
		[id(21), "旧的", "completed", "passed", "2026-03-01"],
		[id(22), "新的", "in_progress", "failed", "2026-03-02"],
		[id(23), "作废", "voided", "passed", "2026-03-03"],
		[id(24), "还没测", "in_progress", "untested", null],
	];
	const insertRun = async ([
		runId,
		name,
		status,
		result,
		executedAt,
	]: (typeof runs)[number]) => {
		await db.query(
			"INSERT INTO test_runs (id, project_id, name, status) VALUES ($1, $2, $3, $4::test_run_status)",
			[runId, PROJECT, name, status]
		);
		await db.query(
			`INSERT INTO test_run_cases (run_id, case_id, result, executed_at, step_results)
			VALUES ($1, $2, $3::test_run_case_result, $4, $5::jsonb)`,
			[
				runId,
				LOGIN,
				result,
				executedAt,
				JSON.stringify([{ comment: "白屏", result: "failed", stepId: "s" }]),
			]
		);
	};
	await Promise.all(runs.map(insertRun));

	expect(await getLatestCaseExecution(LOGIN)).toMatchObject({
		executedByName: null,
		result: "failed",
		runId: id(22),
		runName: "新的",
		stepResults: [{ actualResult: "白屏", result: "failed", stepId: "s" }],
	});
});
