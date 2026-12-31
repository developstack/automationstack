import { and, asc, desc, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";

import { db } from "../index";
import type { CasePriority, CaseStatus } from "../schema/test-cases";
import { testCases } from "../schema/test-cases";
import {
	type RunCaseStepResult,
	type TestRunCaseResult,
	testRunCases,
	testRuns,
} from "../schema/test-runs";
import { users } from "../schema/users";

/** 最多列出这么多条引用一条用例的用例。 */
export const MAX_REFERENCING_CASES = 50;

export interface ReferencingCase {
	id: string;
	name: string;
	priority: CasePriority;
	status: CaseStatus;
}

/** 正文中有链接指向这条用例的用例。链接的格式见 packages/api/src/lib/case-link-ref.ts。 */
export function listReferencingCases(
	projectId: string,
	caseId: string
): Promise<ReferencingCase[]> {
	const pattern = `%](case:${caseId})%`;
	return db
		.select({
			id: testCases.id,
			name: testCases.name,
			priority: testCases.priority,
			status: testCases.status,
		})
		.from(testCases)
		.where(
			and(
				eq(testCases.projectId, projectId),
				ne(testCases.id, caseId),
				isNull(testCases.deletedAt),
				sql`(${testCases.preconditions} ilike ${pattern} or ${testCases.steps}::text ilike ${pattern})`
			)
		)
		.orderBy(asc(testCases.name), asc(testCases.id))
		.limit(MAX_REFERENCING_CASES);
}

export interface LatestCaseExecution {
	caseVersion: number | null;
	comment: string | null;
	executedAt: Date;
	executedByName: string | null;
	result: TestRunCaseResult;
	runId: string;
	runName: string;
	stepResults: RunCaseStepResult[];
}

/** 一条用例最近一次有结论的执行。已作废的测试任务不计入。 */
export async function getLatestCaseExecution(
	caseId: string
): Promise<LatestCaseExecution | null> {
	const [row] = await db
		.select({
			caseVersion: testRunCases.caseVersion,
			comment: testRunCases.comment,
			executedAt: testRunCases.executedAt,
			executedByName: users.username,
			result: testRunCases.result,
			runId: testRuns.id,
			runName: testRuns.name,
			stepResults: testRunCases.stepResults,
		})
		.from(testRunCases)
		.innerJoin(testRuns, eq(testRuns.id, testRunCases.runId))
		.leftJoin(users, eq(users.id, testRunCases.executedBy))
		.where(
			and(
				eq(testRunCases.caseId, caseId),
				isNotNull(testRunCases.executedAt),
				ne(testRunCases.result, "untested"),
				ne(testRuns.status, "voided")
			)
		)
		.orderBy(desc(testRunCases.executedAt))
		.limit(1);
	if (row === undefined || row.executedAt === null) {
		return null;
	}
	return { ...row, executedAt: row.executedAt };
}
