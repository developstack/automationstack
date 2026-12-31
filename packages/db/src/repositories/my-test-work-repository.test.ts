import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import {
	listMyTestWork,
	type MyTestWorkFilter,
} from "./my-test-work-repository";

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

const id = (suffix: string) =>
	`81000000-0000-4000-8000-${suffix.padStart(12, "0")}`;
const ME = id("a1");
const OTHER = id("a2");
const JOINED = id("b1");
/** 我离开了这个项目，以前的指派仍然保留。 */
const LEFT = id("b2");
const PARENT = id("c1");
const CHILD = id("c2");
const LEFT_MODULE = id("c3");

function memoryDb(): PGlite {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client;
}

beforeAll(async () => {
	await migrateAll(memoryDb());
	await memoryDb().exec(`
		INSERT INTO users (id, username) VALUES ('${ME}', 'me'), ('${OTHER}', 'other');
		INSERT INTO projects (id, name) VALUES ('${JOINED}', '商城'), ('${LEFT}', '旧项目');
		INSERT INTO project_members (project_id, user_id) VALUES ('${JOINED}', '${ME}');
		INSERT INTO modules (id, project_id, parent_id, name) VALUES
			('${PARENT}', '${JOINED}', NULL, '支付'),
			('${CHILD}', '${JOINED}', '${PARENT}', '退款'),
			('${LEFT_MODULE}', '${LEFT}', NULL, '登录');
		INSERT INTO test_cases (id, project_id, module_id, name, priority) VALUES
			('${id("d1")}', '${JOINED}', '${PARENT}', '付款', 'P0'),
			('${id("d2")}', '${JOINED}', '${CHILD}', '退款', 'P1'),
			('${id("d3")}', '${JOINED}', '${PARENT}', '已测', 'P0'),
			('${id("d4")}', '${JOINED}', '${PARENT}', '别人的', 'P0'),
			('${id("d5")}', '${LEFT}', '${LEFT_MODULE}', '登录', 'P0');
		INSERT INTO test_runs (id, project_id, name, status, created_at) VALUES
			('${id("e1")}', '${JOINED}', '回归', 'in_progress', '2026-01-02'),
			('${id("e2")}', '${JOINED}', '冒烟', 'ready', '2026-01-03'),
			('${id("e3")}', '${JOINED}', '待评审', 'pending_review', '2026-01-04'),
			('${id("e4")}', '${LEFT}', '旧任务', 'ready', '2026-01-01');
		INSERT INTO test_run_cases (run_id, case_id, assignee_id, result, sort_order) VALUES
			('${id("e1")}', '${id("d1")}', '${ME}', 'untested', 1),
			('${id("e1")}', '${id("d2")}', '${ME}', 'untested', 0),
			('${id("e1")}', '${id("d3")}', '${ME}', 'passed', 2),
			('${id("e1")}', '${id("d4")}', '${OTHER}', 'untested', 3),
			('${id("e2")}', '${id("d1")}', '${ME}', 'untested', 0),
			('${id("e3")}', '${id("d1")}', '${ME}', 'untested', 0),
			('${id("e4")}', '${id("d5")}', '${ME}', 'untested', 0);
	`);
}, 60_000);

afterAll(async () => {
	await memoryDb().close();
});

async function work(filter: Partial<MyTestWorkFilter> = {}) {
	const page = await listMyTestWork({
		seesAllProjects: false,
		userId: ME,
		...filter,
	});
	return {
		...page,
		names: page.runs.map((run) => [
			run.runName,
			...run.cases.map((item) => item.name),
		]),
	};
}

describe("listMyTestWork：指派给我的未测用例", () => {
	it.each<[string, Partial<MyTestWorkFilter>, string[][]]>([
		[
			"只列出可以测试的任务，最新的在前",
			{},
			[
				["冒烟", "付款"],
				["回归", "退款", "付款"],
			],
		],
		["按优先级", { priority: ["P1"] }, [["回归", "退款"]]],
		[
			"模块包括子模块",
			{ moduleId: PARENT },
			[
				["冒烟", "付款"],
				["回归", "退款", "付款"],
			],
		],
		["子模块", { moduleId: CHILD }, [["回归", "退款"]]],
		["已离开的项目不返回", { projectId: LEFT }, []],
		[
			"管理员可以查看所有项目",
			{ projectId: LEFT, seesAllProjects: true },
			[["旧任务", "登录"]],
		],
		["按用户", { userId: OTHER }, []],
	])("%s", async (_name, filter, names) => {
		expect((await work(filter)).names).toEqual(names);
	});

	it("进度计算任务中全部我的用例，不受筛选影响", async () => {
		const { runs } = await work({ priority: ["P1"] });
		expect(runs[0]).toMatchObject({
			mine: { done: 1, total: 3 },
			projectName: "商城",
			status: "in_progress",
		});
	});

	it("按用例分页，页码超过最后一页时返回最后一页", async () => {
		expect(await work({ page: 9, pageSize: 2 })).toMatchObject({
			names: [["回归", "付款"]],
			page: 2,
			total: 3,
		});
	});
});
