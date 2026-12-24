import { expect, it } from "vitest";

import { renderConditions } from "./sql-render-fixtures";
import {
	buildTestRunListConditions,
	type ListTestRunsFilter,
} from "./test-run-list-filter-core";

const PROJECT_ID = "00000000-0000-4000-8000-000000000001";
const USER_ID = "00000000-0000-4000-8000-000000000002";
const PROJECT = '"test_runs"."project_id" = $1';

// 不选状态时排除已作废的测试任务；选了状态（包括已作废）只显示这个状态；关键词也不显示已作废
it.each<[string, Omit<ListTestRunsFilter, "projectId">, string, unknown[]]>([
	[
		"不选状态：不包含已作废",
		{},
		`(${PROJECT} and "test_runs"."status" <> $2)`,
		[PROJECT_ID, "voided"],
	],
	[
		"选「已作废」：只显示已作废",
		{ status: "voided" },
		`(${PROJECT} and "test_runs"."status" = $2)`,
		[PROJECT_ID, "voided"],
	],
	[
		"选其他状态：只显示这个状态",
		{ status: "in_progress" },
		`(${PROJECT} and "test_runs"."status" = $2)`,
		[PROJECT_ID, "in_progress"],
	],
	[
		"关键词：按名称包含匹配",
		{ keyword: "登录" },
		`(${PROJECT} and "test_runs"."status" <> $2 and "test_runs"."name" ilike $3)`,
		[PROJECT_ID, "voided", "%登录%"],
	],
	[
		"指派给用户的",
		{ involving: { scope: "assigned", userId: USER_ID } },
		`(${PROJECT} and "test_runs"."status" <> $2 and exists (select 1 from "test_run_cases" where "test_run_cases"."run_id" = "test_runs"."id" and "test_run_cases"."assignee_id" = $3))`,
		[PROJECT_ID, "voided", USER_ID],
	],
	[
		"用户创建的",
		{ involving: { scope: "created", userId: USER_ID } },
		`(${PROJECT} and "test_runs"."status" <> $2 and "test_runs"."created_by" = $3)`,
		[PROJECT_ID, "voided", USER_ID],
	],
	[
		"与用户有关：用户创建的或指派给用户的",
		{ involving: { scope: "related", userId: USER_ID } },
		`(${PROJECT} and "test_runs"."status" <> $2 and ("test_runs"."created_by" = $3 or exists (select 1 from "test_run_cases" where "test_run_cases"."run_id" = "test_runs"."id" and "test_run_cases"."assignee_id" = $4)))`,
		[PROJECT_ID, "voided", USER_ID, USER_ID],
	],
])("%s", (_name, filter, sql, params) => {
	expect(
		renderConditions(
			buildTestRunListConditions({ ...filter, projectId: PROJECT_ID })
		)
	).toEqual({
		params,
		sql,
	});
});
