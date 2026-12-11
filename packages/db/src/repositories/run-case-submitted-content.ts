import { and, eq, type SQL, sql } from "drizzle-orm";

import {
	type CasePriority,
	type CaseStatus,
	type CaseStep,
	caseVersions,
	testCases,
} from "../schema/test-cases";
import { testRunCases } from "../schema/test-runs";

/**
 * 已提交的测试任务显示用例执行时的版本，不显示用例现在的内容。
 * 查询用 leftJoin(caseVersions, submittedRunCaseVersionJoin(runId))，并且只查询这个测试任务的用例行。
 * 测试任务不是已提交，或用例行没有版本，或找不到这个版本时，没有匹配的行，内容取自用例现在的内容。
 * 测试任务的状态用 runId 查询，与用例行无关，所以数据库每次查询只执行一次，不是每行执行一次。
 */
export function submittedRunCaseVersionJoin(runId: string): SQL {
	return sql`${and(
		eq(caseVersions.caseId, testRunCases.caseId),
		eq(caseVersions.version, testRunCases.caseVersion)
	)} and exists (select 1 from test_runs where id = ${runId} and status = 'submitted')`;
}

/**
 * 键写进 SQL 文本，不作为参数。作为参数时，查询的选择列表和 group by 中同一个表达式的参数编号不同，
 * 数据库会报错，因为 group by 要求两处的表达式完全相同。键都是本文件中的常量。
 */
const snapshotText = (key: SnapshotKey) =>
	sql`${caseVersions.snapshot} ->> ${sql.raw(`'${key}'`)}`;

type SnapshotKey =
	| "maintainer"
	| "name"
	| "preconditions"
	| "priority"
	| "status";

/** 可空字段：有版本行时取版本中的值，值可以是空。 */
function nullableText(
	key: SnapshotKey,
	live: typeof testCases.maintainer | typeof testCases.preconditions
) {
	return sql<
		string | null
	>`case when ${caseVersions.id} is null then ${live} else ${snapshotText(key)} end`;
}

/** 这些表达式取代 testCases 的同名字段。必须和 submittedRunCaseVersionJoin 一起用。 */
export const runCaseContent = {
	/** 有版本行时是执行时的版本号，与显示的内容一致。 */
	currentVersion: sql<number>`coalesce(${caseVersions.version}, ${testCases.currentVersion})`,
	maintainer: nullableText("maintainer", testCases.maintainer),
	name: sql<string>`coalesce(${snapshotText("name")}, ${testCases.name})`,
	preconditions: nullableText("preconditions", testCases.preconditions),
	priority: sql<CasePriority>`coalesce((${snapshotText("priority")})::case_priority, ${testCases.priority})`,
	status: sql<CaseStatus>`coalesce((${snapshotText("status")})::case_status, ${testCases.status})`,
	steps: sql<
		CaseStep[]
	>`coalesce(${caseVersions.snapshot} -> 'steps', ${testCases.steps})`,
	/** 有版本行时是保存这个版本的时间。 */
	updatedAt:
		sql<Date>`coalesce(${caseVersions.createdAt}, ${testCases.updatedAt})`.mapWith(
			testCases.updatedAt
		),
};
