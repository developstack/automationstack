import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import type { SubmittedReportFilter } from "./test-run-report-list-core";
import { listSubmittedReports } from "./test-run-report-list-repository";
import { getTestRunReport } from "./test-run-report-repository";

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
	`61000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PROJECT = id(1);
const MODULE = id(2);
const CASES = [id(11), id(12), id(13)];
const ALICE = id(21);
const BOB = id(22);
const CAROL = id(23);
/** 创建人和执行人：BOTH 由 alice 创建，bob 和 carol 执行；OTHER 由 carol 创建和执行。 */
const BOTH = id(31);
const OTHER = id(32);
const NOBODY = id(33);
const OPEN = id(34);

function query(sql: string, params: unknown[] = []) {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client.query(sql, params);
}

async function seedRun(
	run: { createdBy: string | null; id: string; status?: string },
	executors: (string | null)[]
) {
	const status = run.status ?? "submitted";
	await query(
		`INSERT INTO test_runs (id, project_id, name, status, submitted_at, created_by)
		VALUES ($1, $2, 'r', $3, $4, $5)`,
		[
			run.id,
			PROJECT,
			status,
			status === "submitted" ? new Date().toISOString() : null,
			run.createdBy,
		]
	);
	await query(
		`INSERT INTO test_run_cases (run_id, case_id, result, executed_by, sort_order)
		SELECT $1, c.id, 'passed', e.id, c.ord - 1
		FROM unnest($2::uuid[]) WITH ORDINALITY AS c(id, ord)
		JOIN unnest($3::uuid[]) WITH ORDINALITY AS e(id, ord) USING (ord)`,
		[run.id, CASES, executors]
	);
}

beforeAll(async () => {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	await migrateAll(memory.client);
	await query("INSERT INTO projects (id, name) VALUES ($1, 'p')", [PROJECT]);
	await query(
		"INSERT INTO users (id, username) VALUES ($1, 'alice'), ($2, 'bob'), ($3, 'carol')",
		[ALICE, BOB, CAROL]
	);
	await query(
		"INSERT INTO modules (id, project_id, name) VALUES ($1, $2, 'm')",
		[MODULE, PROJECT]
	);
	await query(
		`INSERT INTO test_cases (id, project_id, module_id, name)
		SELECT id, $2, $3, 'c' FROM unnest($1::uuid[]) AS id`,
		[CASES, PROJECT, MODULE]
	);
	await seedRun({ createdBy: ALICE, id: BOTH }, [CAROL, BOB, BOB]);
	await seedRun({ createdBy: CAROL, id: OTHER }, [CAROL]);
	await seedRun({ createdBy: null, id: NOBODY }, [null]);
	await seedRun({ createdBy: BOB, id: OPEN, status: "in_progress" }, [ALICE]);
}, 60_000);

afterAll(async () => {
	await memory.client?.close();
});

const idsOf = async (filter: SubmittedReportFilter) => {
	const { items, total } = await listSubmittedReports(PROJECT, filter);
	expect(total).toBe(items.length);
	return new Set(items.map((item) => item.run.id));
};

describe("测试报告的创建人和执行人", () => {
	it("每份报告有创建人和不重复的执行人，用例数不受影响", async () => {
		const { items } = await listSubmittedReports(PROJECT);
		const byId = new Map(items.map((item) => [item.run.id, item]));
		expect(byId.get(BOTH)).toMatchObject({
			counts: { passed: 3, total: 3 },
			createdByName: "alice",
			executorNames: ["bob", "carol"],
		});
		expect(byId.get(NOBODY)).toMatchObject({
			createdByName: null,
			executorNames: [],
		});
	});

	it("筛选的选项只来自已提交的报告，不受筛选影响", async () => {
		const page = await listSubmittedReports(PROJECT, { creator: ALICE });
		expect(page.creators).toEqual([
			{ id: ALICE, name: "alice" },
			{ id: CAROL, name: "carol" },
		]);
		expect(page.executors).toEqual([
			{ id: BOB, name: "bob" },
			{ id: CAROL, name: "carol" },
		]);
	});

	it.each<[string, SubmittedReportFilter, string[]]>([
		["创建人", { creator: ALICE }, [BOTH]],
		["执行人", { executor: CAROL }, [BOTH, OTHER]],
		["创建人和执行人同时满足", { creator: CAROL, executor: BOB }, []],
		["我创建的", { involving: { scope: "created", userId: CAROL } }, [OTHER]],
		["我执行的", { involving: { scope: "executed", userId: BOB } }, [BOTH]],
		[
			"与我相关：创建的",
			{ involving: { scope: "related", userId: ALICE } },
			[BOTH],
		],
		[
			"与我相关：执行的和创建的",
			{ involving: { scope: "related", userId: CAROL } },
			[BOTH, OTHER],
		],
	])("筛选：%s", async (_name, filter, expected) => {
		await expect(idsOf(filter)).resolves.toEqual(new Set(expected));
	});

	it("报告页也有创建人和执行人", async () => {
		await expect(getTestRunReport(BOTH)).resolves.toMatchObject({
			createdByName: "alice",
			executorNames: ["bob", "carol"],
		});
	});
});
