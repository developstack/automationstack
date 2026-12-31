import { and, count, desc, eq, inArray, ne, type SQL, sql } from "drizzle-orm";

import { db } from "../index";
import { modules } from "../schema/modules";
import { projectMembers } from "../schema/project-members";
import { projects } from "../schema/projects";
import { type CasePriority, testCases } from "../schema/test-cases";
import {
	type TestRunStatus,
	testRunCases,
	testRuns,
} from "../schema/test-runs";
import { clampPage } from "./list-page";
import { getModuleSubtreeIds } from "./module-subtree";
import { runCaseModuleId } from "./run-case-module";

/** 评审完成、还没有测完的测试任务。只有这些任务中的用例可以写入结论。 */
const TESTABLE_RUN_STATUSES = ["ready", "in_progress"] as const;

export const MY_TEST_WORK_PAGE_SIZE = 50;

export interface MyTestWorkFilter {
	/** 包括子模块。 */
	moduleId?: string;
	page?: number;
	pageSize?: number;
	priority?: CasePriority[];
	projectId?: string;
	/** 为 true 时不检查项目成员：管理员可以查看所有项目。 */
	seesAllProjects: boolean;
	userId: string;
}

export interface MyTestWorkCase {
	caseId: string;
	moduleName: string;
	name: string;
	priority: CasePriority;
	runCaseId: string;
}

export interface MyTestWorkRun {
	/** 这一页中属于这个测试任务的用例。 */
	cases: MyTestWorkCase[];
	/** 测试任务中指派给用户的全部用例的进度，不受筛选影响。 */
	mine: { done: number; total: number };
	projectId: string;
	projectName: string;
	runId: string;
	runName: string;
	status: TestRunStatus;
}

export interface MyTestWorkPage {
	page: number;
	pageSize: number;
	runs: MyTestWorkRun[];
	/** 符合筛选条件的未测用例总数。 */
	total: number;
}

async function workConditions(filter: MyTestWorkFilter): Promise<SQL[]> {
	const conditions: SQL[] = [
		eq(testRunCases.assigneeId, filter.userId),
		eq(testRunCases.result, "untested"),
		inArray(testRuns.status, [...TESTABLE_RUN_STATUSES]),
	];
	if (filter.projectId !== undefined) {
		conditions.push(eq(testRuns.projectId, filter.projectId));
	}
	if (filter.priority !== undefined && filter.priority.length > 0) {
		conditions.push(inArray(testCases.priority, filter.priority));
	}
	if (filter.moduleId !== undefined) {
		const moduleIds = await getModuleSubtreeIds(db, filter.moduleId);
		conditions.push(inArray(runCaseModuleId, moduleIds));
	}
	if (!filter.seesAllProjects) {
		// 用户离开项目后，以前的指派仍然保留，但不能再查看
		conditions.push(
			inArray(
				testRuns.projectId,
				db
					.select({ id: projectMembers.projectId })
					.from(projectMembers)
					.where(eq(projectMembers.userId, filter.userId))
			)
		);
	}
	return conditions;
}

async function progressByRun(
	userId: string,
	runIds: string[]
): Promise<Map<string, { done: number; total: number }>> {
	if (runIds.length === 0) {
		return new Map();
	}
	const rows = await db
		.select({
			done: sql<number>`count(*) filter (where ${ne(testRunCases.result, "untested")})`.mapWith(
				Number
			),
			runId: testRunCases.runId,
			total: count(),
		})
		.from(testRunCases)
		.where(
			and(
				inArray(testRunCases.runId, runIds),
				eq(testRunCases.assigneeId, userId)
			)
		)
		.groupBy(testRunCases.runId);
	return new Map(rows.map(({ runId, ...progress }) => [runId, progress]));
}

function selectWorkRows(where: SQL | undefined) {
	return db
		.select({
			caseId: testCases.id,
			moduleName: modules.name,
			name: testCases.name,
			priority: testCases.priority,
			projectId: projects.id,
			projectName: projects.name,
			runCaseId: testRunCases.id,
			runId: testRuns.id,
			runName: testRuns.name,
			status: testRuns.status,
		})
		.from(testRunCases)
		.innerJoin(testRuns, eq(testRuns.id, testRunCases.runId))
		.innerJoin(projects, eq(projects.id, testRuns.projectId))
		.innerJoin(testCases, eq(testCases.id, testRunCases.caseId))
		.innerJoin(modules, eq(modules.id, runCaseModuleId))
		.where(where)
		.orderBy(
			desc(testRuns.createdAt),
			testRuns.id,
			testRunCases.sortOrder,
			testRunCases.id
		)
		.$dynamic();
}

/** 指派给用户、现在可以测试、还没有结论的用例，按测试任务分组，分页返回。 */
export async function listMyTestWork(
	filter: MyTestWorkFilter
): Promise<MyTestWorkPage> {
	const pageSize = filter.pageSize ?? MY_TEST_WORK_PAGE_SIZE;
	const where = and(...(await workConditions(filter)));
	const [countRow] = await db
		.select({ value: count() })
		.from(testRunCases)
		.innerJoin(testRuns, eq(testRuns.id, testRunCases.runId))
		.innerJoin(testCases, eq(testCases.id, testRunCases.caseId))
		.where(where);
	const total = countRow?.value ?? 0;
	const page = clampPage(filter.page, total, pageSize);
	const rows = await selectWorkRows(where)
		.limit(pageSize)
		.offset((page - 1) * pageSize);
	const progress = await progressByRun(filter.userId, [
		...new Set(rows.map((row) => row.runId)),
	]);
	const runs = new Map<string, MyTestWorkRun>();
	for (const row of rows) {
		const { caseId, moduleName, name, priority, runCaseId, ...run } = row;
		const group = runs.get(row.runId) ?? {
			...run,
			cases: [],
			mine: progress.get(row.runId) ?? { done: 0, total: 0 },
		};
		group.cases.push({ caseId, moduleName, name, priority, runCaseId });
		runs.set(row.runId, group);
	}
	return { page, pageSize, runs: [...runs.values()], total };
}
