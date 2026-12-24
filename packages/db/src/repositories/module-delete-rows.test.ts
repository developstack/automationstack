import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import { listTestCases } from "./case-list-repository";
import { createTestCase } from "./case-mutations-repository";
import { listCaseLinkTargets, searchTestCases } from "./case-search-repository";
import { listMindmapCaseNodes } from "./mindmap-repository";
import {
	createModule,
	listModulesByProject,
	removeModule,
	renameModule,
} from "./modules-repository";
import { getProjectIdByModuleId } from "./project-scope-repository";
import { getProjectCoverageStats } from "./project-stats-coverage";
import { getProjectOverviewStats } from "./project-stats-repository";
import { addCasesToRun } from "./test-run-cases-repository";
import { getTestRunDetail } from "./test-run-detail-repository";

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
	`71000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PROJECT = id(1);
const PARENT = id(2);
const CHILD = id(3);
const AFTER = id(4);
const RUN = id(5);
const OTHER_RUN = id(6);
const USED = id(11);
const UNUSED = id(12);
const ACTOR = { actorId: null, actorName: "alice" };

function memoryDb(): PGlite {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client;
}

const setStatus = (status: string) =>
	memoryDb().query(
		"UPDATE test_cases SET status = $2::case_status WHERE id = $1",
		[USED, status]
	);

/** 「支付」→「退款」，「退款」中有测试任务用过的用例和没有用过的用例；「支付」后面是「账号」。 */
beforeAll(async () => {
	const db = memoryDb();
	await migrateAll(db);
	await db.query("INSERT INTO projects (id, name) VALUES ($1, '项目')", [
		PROJECT,
	]);
	await db.query(
		`INSERT INTO modules (id, project_id, parent_id, name, sort_order) VALUES
		($1, $4, NULL, '支付', 0), ($2, $4, $1, '退款', 0), ($3, $4, NULL, '账号', 1)`,
		[PARENT, CHILD, AFTER, PROJECT]
	);
	await db.query(
		`INSERT INTO test_cases (id, project_id, module_id, name, source_ref) VALUES
		($1, $3, $4, '用过', 'REF-1'), ($2, $3, $4, '没用过', 'REF-2')`,
		[USED, UNUSED, PROJECT, CHILD]
	);
	await db.query(
		"INSERT INTO test_runs (id, project_id, name) VALUES ($1, $3, '回归'), ($2, $3, '另一个')",
		[RUN, OTHER_RUN, PROJECT]
	);
	await db.query(
		"INSERT INTO test_run_cases (run_id, case_id, module_id) VALUES ($1, $2, $3)",
		[RUN, USED, CHILD]
	);
}, 60_000);

afterAll(async () => {
	await memoryDb().close();
});

describe("删除模块，其中有测试任务用过的用例（ADR 0014）", () => {
	it("用例没有废弃：不删除，只列出这条用例", async () => {
		await setStatus("active");
		await expect(removeModule(PARENT, ACTOR)).resolves.toMatchObject({
			blockedCases: [{ id: USED }],
			kind: "blocked",
			referencedCaseCount: 1,
		});
		expect(await listModulesByProject(PROJECT)).toHaveLength(3);
	});

	it("用例链接只找到这个项目中的用例", async () => {
		expect(await listCaseLinkTargets(PROJECT, [USED, id(99)])).toMatchObject([
			{ id: USED, name: "用过" },
		]);
		expect(await listCaseLinkTargets(id(98), [USED])).toEqual([]);
	});

	it("用例都已废弃：删除模块，后面的模块前移，没有用过的用例删除行", async () => {
		await setStatus("deprecated");
		await expect(removeModule(PARENT, ACTOR)).resolves.toMatchObject({
			kind: "removed",
		});
		expect(await listModulesByProject(PROJECT)).toMatchObject([
			{ id: AFTER, sortOrder: 0 },
		]);
		const { rows } = await memoryDb().query("SELECT id FROM test_cases");
		expect(rows).toEqual([{ id: USED }]);
	});

	it("列表、搜索、脑图和统计都不再包含删除的模块和用例", async () => {
		expect((await listTestCases({ projectId: PROJECT })).total).toBe(0);
		expect(
			await searchTestCases({ keyword: "用过", projectId: PROJECT })
		).toEqual([]);
		expect(await listMindmapCaseNodes(PROJECT)).toEqual([]);
		expect(await listCaseLinkTargets(PROJECT, [USED])).toEqual([]);
		expect(await getProjectOverviewStats(PROJECT)).toMatchObject({
			totalCases: 0,
		});
		expect((await getProjectCoverageStats(PROJECT)).modules).toMatchObject([
			{ moduleId: AFTER },
		]);
	});

	it("历史测试任务仍然显示这条用例和它的模块", async () => {
		const detail = JSON.stringify(await getTestRunDetail(RUN));
		expect(detail).toContain("用过");
		expect(detail).toContain("退款");
	});

	it("两条用例的删除都写入操作记录", async () => {
		const { rows } = await memoryDb().query(
			"SELECT case_name FROM case_activities WHERE action = 'deleted' ORDER BY case_name"
		);
		expect(rows).toEqual([{ case_name: "没用过" }, { case_name: "用过" }]);
	});

	it("不能再使用删除的模块和用例；sourceRef 可以重新使用", async () => {
		expect(await getProjectIdByModuleId(CHILD)).toBeNull();
		expect(await renameModule(CHILD, "新名称")).toEqual({ kind: "not-found" });
		await expect(
			addCasesToRun({ actorId: null, caseIds: [USED], runId: OTHER_RUN })
		).resolves.toMatchObject({ invalidCaseIds: [USED] });
		const input = {
			...ACTOR,
			name: "重新导入",
			projectId: PROJECT,
			sourceRef: "REF-1",
		};
		await expect(
			createTestCase({ ...input, moduleId: CHILD })
		).resolves.toMatchObject({ kind: "invalid-module" });
		await expect(
			createTestCase({ ...input, moduleId: AFTER })
		).resolves.toMatchObject({ kind: "created" });
	});

	it("没有被测试任务用过的模块仍然删除行", async () => {
		const created = await createModule({
			name: "空模块",
			parentId: null,
			projectId: PROJECT,
		});
		const moduleId = created.kind === "ok" ? created.module.id : "";
		await removeModule(moduleId, ACTOR);
		const { rows } = await memoryDb().query(
			"SELECT id FROM modules WHERE id = $1",
			[moduleId]
		);
		expect(rows).toEqual([]);
	});
});
