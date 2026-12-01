import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import { TEST_RUN_PAGE_SIZE } from "./test-run-list-constants";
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

const PROJECT = "61000000-0000-4000-8000-000000000001";
const OTHER_PROJECT = "61000000-0000-4000-8000-000000000002";
const START = Date.UTC(2026, 10, 1);

function memoryDb(): PGlite {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client;
}

/** 第 n 个测试任务在第 n 分钟创建，名称为「任务 n」。from 到 to 包含两端。 */
async function seedRuns(
	projectId: string,
	from: number,
	to: number,
	status = "ready"
) {
	await memoryDb().query(
		`INSERT INTO test_runs (project_id, name, status, created_at)
		SELECT $1, '任务 ' || n, $2::test_run_status, $3::timestamptz + n * interval '1 minute'
		FROM generate_series($4::int, $5::int) AS n`,
		[projectId, status, new Date(START).toISOString(), from, to]
	);
}

const namesOf = (page: Awaited<ReturnType<typeof listTestRuns>>) =>
	page.items.map((item) => item.run.name);

// 一页加一条，最后一页只有最早创建的一条。另有一个已作废的测试任务和一个其他项目的测试任务。
const RUN_COUNT = TEST_RUN_PAGE_SIZE + 1;

beforeAll(async () => {
	await migrateAll(memoryDb());
	await memoryDb().query(
		"INSERT INTO projects (id, name) VALUES ($1, 'p'), ($2, 'q')",
		[PROJECT, OTHER_PROJECT]
	);
	await seedRuns(PROJECT, 1, RUN_COUNT);
	await seedRuns(PROJECT, RUN_COUNT + 1, RUN_COUNT + 1, "voided");
	await seedRuns(OTHER_PROJECT, RUN_COUNT + 2, RUN_COUNT + 2);
});

afterAll(async () => {
	await memoryDb().close();
});

it("第 1 页是最近创建的 TEST_RUN_PAGE_SIZE 个，total 是全部结果的数量", async () => {
	const first = await listTestRuns(PROJECT);
	expect(first).toMatchObject({
		page: 1,
		pageSize: TEST_RUN_PAGE_SIZE,
		total: RUN_COUNT,
	});
	expect(first.items).toHaveLength(TEST_RUN_PAGE_SIZE);
	expect(namesOf(first)[0]).toBe(`任务 ${RUN_COUNT}`);
	expect(namesOf(first)).not.toContain("任务 1");
});

it("第 2 页是剩下的；页码超过最后一页时返回最后一页", async () => {
	const second = await listTestRuns(PROJECT, { page: 2 });
	const beyond = await listTestRuns(PROJECT, { page: 9 });
	expect(namesOf(second)).toEqual(["任务 1"]);
	expect(second).toMatchObject({ page: 2, total: RUN_COUNT });
	expect(beyond).toEqual(second);
});

it("可以指定每页条数：每页 10 个时共 3 页，第 3 页只有最早创建的一个", async () => {
	const third = await listTestRuns(PROJECT, { page: 3, pageSize: 10 });
	expect(third).toMatchObject({ page: 3, pageSize: 10, total: RUN_COUNT });
	expect(namesOf(third)).toEqual(["任务 1"]);
});

it("筛选条件同时作用于 total：选「已作废」只有一个，没有结果时是第 1 页", async () => {
	const voided = await listTestRuns(PROJECT, { page: 3, status: "voided" });
	expect(namesOf(voided)).toEqual([`任务 ${RUN_COUNT + 1}`]);
	expect(voided).toMatchObject({ page: 1, total: 1 });

	const none = await listTestRuns(PROJECT, { keyword: "不存在", page: 2 });
	expect(none).toMatchObject({ items: [], page: 1, total: 0 });
});
