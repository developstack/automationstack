import {
	and,
	asc,
	count,
	desc,
	eq,
	getTableColumns,
	type SQL,
	sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { db } from "../index";
import { type TestRun, testRunCases, testRuns } from "../schema/test-runs";
import { users } from "../schema/users";
import { clampPage } from "./list-page";
import { settleAutoSubmitForProject } from "./test-run-auto-submit-repository";
import { REPORT_PAGE_SIZE } from "./test-run-report-list-constants";
import {
	buildSubmittedReportConditions,
	type SubmittedReportFilter,
} from "./test-run-report-list-core";
import {
	runCountColumns,
	type TestRunResultCounts,
} from "./test-runs-repository";

export interface SubmittedReportItem {
	counts: TestRunResultCounts;
	/** 测试任务创建人的用户名。账号已删除时为 null。 */
	createdByName: string | null;
	/** 执行过其中用例的人，不重复，按用户名排序。 */
	executorNames: string[];
	run: TestRun;
	/** 提交人的用户名。系统自动提交时为 null。 */
	submittedByName: string | null;
}

/** 项目中提交过报告的人。id 为 null 表示系统自动提交。 */
export interface ReportSubmitter {
	id: string | null;
	name: string | null;
}

/** 筛选中的一个人：创建过测试任务，或执行过用例。 */
export interface ReportPerson {
	id: string;
	name: string;
}

export interface SubmittedReportPage {
	/** 项目中已提交的报告的创建人。 */
	creators: ReportPerson[];
	/** 项目中已提交的报告的执行人。 */
	executors: ReportPerson[];
	items: SubmittedReportItem[];
	page: number;
	pageSize: number;
	submitters: ReportSubmitter[];
	total: number;
}

/** 项目中所有已提交的报告的提交人，用于提交人筛选。不受其他筛选条件影响。 */
async function listReportSubmitters(
	projectId: string
): Promise<ReportSubmitter[]> {
	return await db
		.selectDistinct({ id: testRuns.submittedBy, name: users.username })
		.from(testRuns)
		.leftJoin(users, eq(users.id, testRuns.submittedBy))
		.where(and(...buildSubmittedReportConditions(projectId, {})))
		.orderBy(asc(users.username));
}

/** 项目中所有已提交的报告的创建人和执行人，用于筛选。不受其他筛选条件影响。 */
async function listReportPeople(
	projectId: string
): Promise<Pick<SubmittedReportPage, "creators" | "executors">> {
	const submitted = and(...buildSubmittedReportConditions(projectId, {}));
	const person = { id: users.id, name: users.username };
	const [creators, executors] = await Promise.all([
		db
			.selectDistinct(person)
			.from(testRuns)
			.innerJoin(users, eq(users.id, testRuns.createdBy))
			.where(submitted)
			.orderBy(asc(users.username)),
		db
			.selectDistinct(person)
			.from(testRuns)
			.innerJoin(testRunCases, eq(testRunCases.runId, testRuns.id))
			.innerJoin(users, eq(users.id, testRunCases.executedBy))
			.where(submitted)
			.orderBy(asc(users.username)),
	]);
	return { creators, executors };
}

const creator = alias(users, "creator");
const executor = alias(users, "executor");

const executorNamesColumn = sql<
	string[]
>`coalesce(array_agg(distinct ${executor.username}) filter (where ${executor.id} is not null), '{}')`;

function selectReportRows(where: SQL | undefined, page: number) {
	return db
		.select({
			...getTableColumns(testRuns),
			...runCountColumns(),
			createdByName: creator.username,
			executorNames: executorNamesColumn,
			submittedByName: users.username,
		})
		.from(testRuns)
		.leftJoin(testRunCases, eq(testRunCases.runId, testRuns.id))
		.leftJoin(executor, eq(executor.id, testRunCases.executedBy))
		.leftJoin(creator, eq(creator.id, testRuns.createdBy))
		.leftJoin(users, eq(users.id, testRuns.submittedBy))
		.where(where)
		.groupBy(testRuns.id, creator.id, users.id)
		.orderBy(desc(testRuns.submittedAt), desc(testRuns.id))
		.limit(REPORT_PAGE_SIZE)
		.offset((page - 1) * REPORT_PAGE_SIZE);
}

/**
 * 已提交的报告，最近提交的在最前面，每页 REPORT_PAGE_SIZE 条。先结算到期的自动提交。
 * 页码超过最后一页时返回最后一页，返回值中的 page 是实际的页码。
 */
export async function listSubmittedReports(
	projectId: string,
	filter: SubmittedReportFilter & { page?: number } = {}
): Promise<SubmittedReportPage> {
	await settleAutoSubmitForProject(projectId);
	const where = and(...buildSubmittedReportConditions(projectId, filter));
	const [countRow] = await db
		.select({ value: count() })
		.from(testRuns)
		.where(where);
	const reportCount = countRow?.value ?? 0;
	const page = clampPage(filter.page, reportCount, REPORT_PAGE_SIZE);
	const rows = await selectReportRows(where, page);
	const items = rows.map(
		({
			blocked,
			createdByName,
			executorNames,
			failed,
			passed,
			skipped,
			submittedByName,
			total,
			untested,
			...run
		}) => ({
			counts: { blocked, failed, passed, skipped, total, untested },
			createdByName,
			executorNames,
			run,
			submittedByName,
		})
	);
	return {
		...(await listReportPeople(projectId)),
		items,
		page,
		pageSize: REPORT_PAGE_SIZE,
		submitters: await listReportSubmitters(projectId),
		total: reportCount,
	};
}
