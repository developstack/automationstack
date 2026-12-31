import {
	and,
	count,
	countDistinct,
	desc,
	eq,
	getTableColumns,
	inArray,
	type SQL,
	sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../index";
import {
	type TestRun,
	type TestRunCaseResult,
	testRunCases,
	testRuns,
} from "../schema/test-runs";
import { users } from "../schema/users";
import { clampPage } from "./list-page";
import type { DbTransaction } from "./repository-types";
import { settleAutoSubmitForProject } from "./test-run-auto-submit-repository";
import { TEST_RUN_PAGE_SIZE } from "./test-run-list-constants";
import {
	buildTestRunListConditions,
	type ListTestRunsFilter,
} from "./test-run-list-filter-core";

export interface TestRunResultCounts {
	blocked: number;
	failed: number;
	passed: number;
	skipped: number;
	total: number;
	untested: number;
}

export interface TestRunListItem {
	/** 测试任务中用例的指派人，不重复，按用户名排序。 */
	assigneeNames: string[];
	counts: TestRunResultCounts;
	createdByName: string | null;
	/** 指派给当前用户的用例。没有传 viewerId 时都是 0。 */
	mine: { done: number; total: number };
	run: TestRun;
}

export interface TestRunListPage {
	items: TestRunListItem[];
	page: number;
	pageSize: number;
	total: number;
}

function resultCount(result: TestRunCaseResult): SQL<number> {
	return sql<number>`count(${testRunCases.id}) filter (where ${testRunCases.result} = ${result}::test_run_case_result)`.mapWith(
		Number
	);
}

/** 每种判定的用例数。查询必须 left join test_run_cases 并按测试任务分组。 */
export function runCountColumns() {
	return {
		blocked: resultCount("blocked"),
		failed: resultCount("failed"),
		passed: resultCount("passed"),
		skipped: resultCount("skipped"),
		total: count(testRunCases.id),
		untested: resultCount("untested"),
	};
}

const assignee = alias(users, "assignee");

const assigneeNamesColumn = sql<
	string[]
>`coalesce(array_agg(distinct ${assignee.username}) filter (where ${assignee.id} is not null), '{}')`;

/** 指派给一个用户的用例数。done 是已有结论的用例数。 */
function mineColumns(viewerId: string | undefined) {
	const mine =
		viewerId === undefined
			? sql`false`
			: sql`${testRunCases.assigneeId} = ${viewerId}`;
	return {
		mineDone:
			sql<number>`count(${testRunCases.id}) filter (where ${mine} and ${testRunCases.result} <> 'untested')`.mapWith(
				Number
			),
		mineTotal:
			sql<number>`count(${testRunCases.id}) filter (where ${mine})`.mapWith(
				Number
			),
	};
}

export type ListTestRunsOptions = Omit<ListTestRunsFilter, "projectId"> & {
	page?: number;
	/** 每页条数，默认 TEST_RUN_PAGE_SIZE。 */
	pageSize?: number;
	/** 当前用户，用来计算指派给自己的用例数。 */
	viewerId?: string;
};

/** 列表的一页，还没有分页。最近创建的在最前面。 */
function selectRunRows(where: SQL | undefined, viewerId: string | undefined) {
	return db
		.select({
			...getTableColumns(testRuns),
			...runCountColumns(),
			...mineColumns(viewerId),
			assigneeNames: assigneeNamesColumn,
			createdByName: users.username,
		})
		.from(testRuns)
		.leftJoin(testRunCases, eq(testRunCases.runId, testRuns.id))
		.leftJoin(assignee, eq(assignee.id, testRunCases.assigneeId))
		.leftJoin(users, eq(users.id, testRuns.createdBy))
		.where(where)
		.groupBy(testRuns.id, users.id)
		.orderBy(desc(testRuns.createdAt), desc(testRuns.id))
		.$dynamic();
}

/**
 * 测试任务，最近创建的在最前面，分页返回。先结算到期的自动提交。
 * 页码超过最后一页时返回最后一页，返回值中的 page 是实际的页码。
 */
export async function listTestRuns(
	projectId: string,
	filter: ListTestRunsOptions = {}
): Promise<TestRunListPage> {
	const pageSize = filter.pageSize ?? TEST_RUN_PAGE_SIZE;
	await settleAutoSubmitForProject(projectId);
	const where = and(...buildTestRunListConditions({ ...filter, projectId }));
	const [countRow] = await db
		.select({ value: count() })
		.from(testRuns)
		.where(where);
	const runCount = countRow?.value ?? 0;
	const page = clampPage(filter.page, runCount, pageSize);
	const rows = await selectRunRows(where, filter.viewerId)
		.limit(pageSize)
		.offset((page - 1) * pageSize);
	const items = rows.map(
		({
			assigneeNames,
			blocked,
			createdByName,
			failed,
			mineDone,
			mineTotal,
			passed,
			skipped,
			total,
			untested,
			...run
		}) => ({
			assigneeNames,
			counts: { blocked, failed, passed, skipped, total, untested },
			createdByName,
			mine: { done: mineDone, total: mineTotal },
			run,
		})
	);
	return { items, page, pageSize, total: runCount };
}

export async function findTestRun(runId: string): Promise<TestRun | null> {
	const [run] = await db
		.select()
		.from(testRuns)
		.where(eq(testRuns.id, runId))
		.limit(1);
	return run ?? null;
}

export async function countCaseRunReferences(
	tx: DbTransaction,
	caseId: string
): Promise<number> {
	const [row] = await tx
		.select({ value: countDistinct(testRunCases.runId) })
		.from(testRunCases)
		.where(eq(testRunCases.caseId, caseId));
	return row?.value ?? 0;
}

/** 每条用例被几个测试任务用到。没有被用到的用例不在结果中。 */
export async function countRunReferencesByCase(
	tx: DbTransaction,
	caseIds: readonly string[]
): Promise<Map<string, number>> {
	if (caseIds.length === 0) {
		return new Map();
	}
	const rows = await tx
		.select({
			caseId: testRunCases.caseId,
			value: countDistinct(testRunCases.runId),
		})
		.from(testRunCases)
		.where(inArray(testRunCases.caseId, [...caseIds]))
		.groupBy(testRunCases.caseId);
	return new Map(rows.map((row) => [row.caseId, row.value]));
}
