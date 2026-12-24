import { eq, gte, ilike, isNull, lt, or, SQL, sql } from "drizzle-orm";

import { testRunCases, testRuns } from "../schema/test-runs";
import { containsPattern } from "./case-list-filter-core";
import { SYSTEM_SUBMITTER } from "./test-run-report-list-constants";

/** executed：用户执行过其中的用例；created：用户创建测试任务；related：两者之一。 */
export type ReportListScope = "created" | "executed" | "related";

export interface SubmittedReportFilter {
	/** 测试任务创建人的用户 id。 */
	creator?: string;
	/** 执行人的用户 id：这个人至少执行过测试任务中的一条用例。 */
	executor?: string;
	/** 只包含与一个用户有关的报告。不填时包含全部成员的报告。 */
	involving?: { scope: ReportListScope; userId: string };
	keyword?: string;
	/** 只包含在这个时间之前提交的报告（不含这个时间）。 */
	submittedBefore?: Date;
	/** 只包含在这个时间或之后提交的报告。 */
	submittedFrom?: Date;
	/** 提交人的用户 id，或 SYSTEM_SUBMITTER。 */
	submitter?: string;
}

function executedBy(userId: string): SQL {
	return sql`exists (select 1 from ${testRunCases} where ${testRunCases.runId} = ${testRuns.id} and ${testRunCases.executedBy} = ${userId})`;
}

function involvingCondition({
	scope,
	userId,
}: NonNullable<SubmittedReportFilter["involving"]>): SQL | undefined {
	const created = eq(testRuns.createdBy, userId);
	if (scope === "created") {
		return created;
	}
	const executed = executedBy(userId);
	return scope === "executed" ? executed : or(created, executed);
}

function peopleConditions(filter: SubmittedReportFilter): SQL[] {
	const involving = filter.involving && involvingCondition(filter.involving);
	return [
		filter.creator && eq(testRuns.createdBy, filter.creator),
		filter.executor && executedBy(filter.executor),
		involving,
	].filter((condition) => condition instanceof SQL);
}

/** 测试报告列表的筛选条件：只包含项目中已提交的测试任务。 */
export function buildSubmittedReportConditions(
	projectId: string,
	filter: SubmittedReportFilter
): SQL[] {
	const conditions: SQL[] = [
		eq(testRuns.projectId, projectId),
		eq(testRuns.status, "submitted"),
		...peopleConditions(filter),
	];
	if (filter.keyword) {
		conditions.push(ilike(testRuns.name, containsPattern(filter.keyword)));
	}
	if (filter.submitter === SYSTEM_SUBMITTER) {
		conditions.push(isNull(testRuns.submittedBy));
	} else if (filter.submitter) {
		conditions.push(eq(testRuns.submittedBy, filter.submitter));
	}
	if (filter.submittedFrom) {
		conditions.push(gte(testRuns.submittedAt, filter.submittedFrom));
	}
	if (filter.submittedBefore) {
		conditions.push(lt(testRuns.submittedAt, filter.submittedBefore));
	}
	return conditions;
}
