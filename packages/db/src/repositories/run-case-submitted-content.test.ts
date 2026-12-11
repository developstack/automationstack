import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import { getTestRunDetail } from "./test-run-detail-repository";
import { loadFailedAndBlockedCases } from "./test-run-report-failed-and-blocked-cases";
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

const PROJECT = "41000000-0000-4000-8000-000000000001";
const MODULE = "41000000-0000-4000-8000-000000000002";
const CASE = "41000000-0000-4000-8000-000000000003";
const SUBMITTED_RUN = "41000000-0000-4000-8000-000000000011";
const SUBMITTED_NO_VERSION_RUN = "41000000-0000-4000-8000-000000000012";
const IN_PROGRESS_RUN = "41000000-0000-4000-8000-000000000013";

interface Content {
	name: string;
	priority: string;
	step: string;
	version: number;
}

/** 执行时的版本保存的时间，早于用例现在的更新时间。 */
const TESTED_AT = "2026-01-01T00:00:00.000Z";

/** 执行时的版本（版本 1）和用例现在的内容（版本 2）。 */
const TESTED: Content = {
	name: "下单支付",
	priority: "P1",
	step: "点击支付",
	version: 1,
};
const LIVE: Content = {
	name: "下单支付（改）",
	priority: "P3",
	step: "点击付款",
	version: 2,
};

const stepsOf = (content: Content) => [
	{ expected: "成功", id: "s1", step: content.step },
];

const snapshotOf = (content: Content) => ({
	caseType: "functional",
	maintainer: "旧维护人",
	moduleId: MODULE,
	name: content.name,
	preconditions: "旧前置条件",
	priority: content.priority,
	sourceRef: null,
	status: "draft",
	steps: stepsOf(content),
	tags: [],
});

function memoryDb(): PGlite {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client;
}

/** 用例已经改到版本 2。三个测试任务都记录了版本 1；其中一个没有记录版本。 */
async function seed(db: PGlite): Promise<void> {
	await db.query("INSERT INTO projects (id, name) VALUES ($1, '项目')", [
		PROJECT,
	]);
	await db.query(
		"INSERT INTO modules (id, project_id, name) VALUES ($1, $2, '支付')",
		[MODULE, PROJECT]
	);
	await db.query(
		`INSERT INTO test_cases (id, project_id, module_id, name, priority, steps, maintainer, preconditions, current_version)
		VALUES ($1, $2, $3, $4, $5::case_priority, $6::jsonb, '新维护人', '新前置条件', 2)`,
		[
			CASE,
			PROJECT,
			MODULE,
			LIVE.name,
			LIVE.priority,
			JSON.stringify(stepsOf(LIVE)),
		]
	);
	await db.query(
		`INSERT INTO case_versions (case_id, version, snapshot, created_at)
		VALUES ($1, 1, $2::jsonb, $4), ($1, 2, $3::jsonb, now())`,
		[
			CASE,
			JSON.stringify(snapshotOf(TESTED)),
			JSON.stringify(snapshotOf(LIVE)),
			TESTED_AT,
		]
	);
	await db.query(
		`INSERT INTO test_runs (id, project_id, name, status, submitted_at)
		VALUES ($1, $4, '已提交', 'submitted', now()),
			($2, $4, '已提交，没有版本', 'submitted', now()),
			($3, $4, '测试中', 'in_progress', null)`,
		[SUBMITTED_RUN, SUBMITTED_NO_VERSION_RUN, IN_PROGRESS_RUN, PROJECT]
	);
	await db.query(
		`INSERT INTO test_run_cases (run_id, case_id, result, case_version)
		VALUES ($1, $4, 'failed', 1), ($2, $4, 'failed', null), ($3, $4, 'failed', 1)`,
		[SUBMITTED_RUN, SUBMITTED_NO_VERSION_RUN, IN_PROGRESS_RUN, CASE]
	);
}

const EXPECTATIONS: [string, string, Content][] = [
	["a submitted run shows the tested version", SUBMITTED_RUN, TESTED],
	[
		"a submitted run item without a version falls back to the live case",
		SUBMITTED_NO_VERSION_RUN,
		LIVE,
	],
	["a run in progress shows the live case", IN_PROGRESS_RUN, LIVE],
];

describe("测试任务中用例的内容：已提交时取执行时的版本", () => {
	beforeAll(async () => {
		await migrateAll(memoryDb());
		await seed(memoryDb());
	}, 60_000);

	afterAll(async () => {
		await memoryDb().close();
	});

	it.each(EXPECTATIONS)("detail: %s", async (_label, runId, expected) => {
		const detail = await getTestRunDetail(runId);
		const [item] = detail?.cases ?? [];
		expect(item?.testCase).toMatchObject({
			currentVersion: expected.version,
			name: expected.name,
			priority: expected.priority,
			steps: stepsOf(expected),
		});
	});

	it("detail: a submitted run takes the nullable fields from the tested version", async () => {
		const detail = await getTestRunDetail(SUBMITTED_RUN);
		const testCase = detail?.cases[0]?.testCase;
		expect(testCase).toMatchObject({
			maintainer: "旧维护人",
			preconditions: "旧前置条件",
		});
		expect(testCase?.updatedAt).toEqual(new Date(TESTED_AT));
	});

	it.each(EXPECTATIONS)(
		"report failed cases: %s",
		async (_label, runId, expected) => {
			const [item] = await loadFailedAndBlockedCases(runId);
			expect(item).toMatchObject({
				name: expected.name,
				priority: expected.priority,
				steps: [{ id: "s1", step: expected.step }],
			});
		}
	);

	it.each(EXPECTATIONS)(
		"report priority statistics: %s",
		async (_label, runId, expected) => {
			const report = await getTestRunReport(runId);
			expect(
				report?.priorities.map(({ priority, total }) => [priority, total])
			).toEqual([[expected.priority, 1]]);
		}
	);
});
