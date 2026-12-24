import { eq, ilike, ne, or, type SQL, sql } from "drizzle-orm";

import {
	type TestRunStatus,
	testRunCases,
	testRuns,
} from "../schema/test-runs";
import { containsPattern } from "./case-list-filter-core";

/** assigned：有用例指派给用户；created：用户创建；related：两者之一。 */
export type TestRunListScope = "assigned" | "created" | "related";

export interface ListTestRunsFilter {
	/** 只显示与一个用户有关的测试任务。不填时显示全部成员的测试任务。 */
	involving?: { scope: TestRunListScope; userId: string };
	keyword?: string;
	projectId: string;
	status?: TestRunStatus;
}

/** 不选状态筛选时，列表不显示这个状态的测试任务。 */
const HIDDEN_BY_DEFAULT_STATUS: TestRunStatus = "voided";

function assignedTo(userId: string): SQL {
	return sql`exists (select 1 from ${testRunCases} where ${testRunCases.runId} = ${testRuns.id} and ${testRunCases.assigneeId} = ${userId})`;
}

function involvingCondition({
	scope,
	userId,
}: NonNullable<ListTestRunsFilter["involving"]>): SQL | undefined {
	const created = eq(testRuns.createdBy, userId);
	if (scope === "created") {
		return created;
	}
	const assigned = assignedTo(userId);
	return scope === "assigned" ? assigned : or(created, assigned);
}

/** 测试任务列表的筛选条件。不选状态时不包含已作废的测试任务，选了「已作废」才显示。 */
export function buildTestRunListConditions(filter: ListTestRunsFilter): SQL[] {
	const conditions: SQL[] = [
		eq(testRuns.projectId, filter.projectId),
		filter.status
			? eq(testRuns.status, filter.status)
			: ne(testRuns.status, HIDDEN_BY_DEFAULT_STATUS),
	];
	if (filter.keyword) {
		conditions.push(ilike(testRuns.name, containsPattern(filter.keyword)));
	}
	const involving = filter.involving && involvingCondition(filter.involving);
	if (involving) {
		conditions.push(involving);
	}
	return conditions;
}
