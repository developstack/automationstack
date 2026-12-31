import { listMyWorkSchema } from "@automationstack/api/schemas/test-run";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
	type ApiClient,
	jsonResult,
	safeToolCall,
	type ToolResult,
} from "./tool-helpers";

export const RUN_CASES_DEFAULT_PAGE_SIZE = 10;

export const RUN_CASES_MAX_PAGE_SIZE = 20;

const LIST_MY_TEST_WORK_DESCRIPTION =
	"List what YOU (the owner of the API token) still have to test: the untested " +
	"cases that are assigned to you, grouped by test run (测试任务), newest run " +
	"first. Use it for questions such as 'what do I have to test today?'. Only " +
	"runs in ready or in_progress are listed: a run in pending_review cannot be " +
	"tested yet. Each run has its url, status and mine {done, total}, which " +
	"counts all your cases in the run. cases[] has names, priorities and module " +
	"names, not bodies; read the bodies with get_test_run. total counts all " +
	"matching cases and pages are cut by case, so one run can continue on the " +
	"next page. This tool is read-only.";

const GET_TEST_RUN_DESCRIPTION =
	"Read ONE test run (测试任务) and the full content of its cases: " +
	"preconditions, steps, expected results, and the verdicts and actual results " +
	"so far. Each step has its stepId and attachmentCount, the number of images " +
	"and videos that are already in its actual result; the files themselves are " +
	"not returned. By default it returns only the cases that are assigned to you and " +
	"still untested; set scope to 'mine' or 'all' for more. counts and mine " +
	"describe the whole run, so an empty cases[] does not mean an empty run. " +
	"Use the runId from list_my_test_work, or the last path segment of the " +
	"run's URL (/projects/<projectId>/test-runs/<runId>). You must be a member " +
	"of the project. This tool is read-only. Write verdicts with " +
	"record_test_results, which needs runCaseId, caseVersion and stepId. Never " +
	"say that a case passed because you read it.";

const getTestRunInput = {
	page: z.number().int().min(1).optional().describe("1-based page number."),
	pageSize: z
		.number()
		.int()
		.min(1)
		.max(RUN_CASES_MAX_PAGE_SIZE)
		.optional()
		.describe("Cases per page (default 10)."),
	runId: z.uuid().describe("Id of the test run."),
	scope: z
		.enum(["mine_untested", "mine", "all"])
		.optional()
		.describe(
			"mine_untested (default) = assigned to you and untested; mine = all " +
				"assigned to you; all = every case of the run."
		),
};

type GetTestRunInput = z.infer<z.ZodObject<typeof getTestRunInput>>;

type RunDetail = Awaited<ReturnType<ApiClient["testRuns"]["get"]>>;
type RunCaseItem = RunDetail["cases"][number];

export interface TestWorkContext {
	/** 前端页面的地址，用来生成测试任务的链接。 */
	siteUrl: string;
	/** API Token 的所属用户。 */
	userId: string;
}

function runUrl(siteUrl: string, projectId: string, runId: string): string {
	return new URL(`/projects/${projectId}/test-runs/${runId}`, siteUrl).href;
}

function progressOf(cases: readonly RunCaseItem[]) {
	const done = cases.filter(({ runCase }) => runCase.result !== "untested");
	return { done: done.length, total: cases.length };
}

type StepCounts = Awaited<
	ReturnType<ApiClient["testRunAttachments"]["countBySteps"]>
>;

/** 一条用例的正文和已有的结论。步骤的截图不返回给 MCP，只返回实际附件的数量。 */
function shapeRunCase(
	{ assignee, runCase, testCase }: RunCaseItem,
	stepCounts: StepCounts
) {
	const countById = new Map(
		stepCounts
			.filter((item) => item.runCaseId === runCase.id)
			.map((item) => [item.stepId, item.count])
	);
	const resultById = new Map(
		runCase.stepResults.map((item) => [item.stepId, item])
	);
	return {
		assignee: assignee?.username ?? null,
		caseId: testCase.id,
		caseVersion: testCase.currentVersion,
		comment: runCase.comment,
		moduleName: testCase.moduleName,
		name: testCase.name,
		preconditions: testCase.preconditions,
		priority: testCase.priority,
		result: runCase.result,
		runCaseId: runCase.id,
		steps: testCase.steps.map(({ expected, id, step }) => ({
			actualResult: resultById.get(id)?.actualResult ?? null,
			attachmentCount: countById.get(id) ?? 0,
			expected,
			result: resultById.get(id)?.result ?? null,
			step,
			stepId: id,
		})),
	};
}

async function getTestRun(
	client: ApiClient,
	{ siteUrl, userId }: TestWorkContext,
	input: GetTestRunInput
): Promise<ToolResult> {
	const { runId } = input;
	const [{ cases, run }, stepCounts] = await Promise.all([
		client.testRuns.get({ runId }),
		client.testRunAttachments.countBySteps({ runId }),
	]);
	const { page = 1, pageSize = RUN_CASES_DEFAULT_PAGE_SIZE } = input;
	const scope = input.scope ?? "mine_untested";
	const mine = cases.filter(({ runCase }) => runCase.assigneeId === userId);
	const byScope = {
		all: cases,
		mine,
		mine_untested: mine.filter(({ runCase }) => runCase.result === "untested"),
	};
	const matched = byScope[scope];
	return jsonResult({
		cases: matched
			.slice((page - 1) * pageSize, page * pageSize)
			.map((item) => shapeRunCase(item, stepCounts)),
		counts: progressOf(cases),
		mine: progressOf(mine),
		page,
		pageSize,
		run: {
			description: run.description,
			id: run.id,
			name: run.name,
			projectId: run.projectId,
			status: run.status,
			url: runUrl(siteUrl, run.projectId, run.id),
		},
		scope,
		total: matched.length,
	});
}

export function registerTestWorkTools(
	server: McpServer,
	client: ApiClient,
	context: TestWorkContext
): void {
	server.registerTool(
		"list_my_test_work",
		{
			annotations: { readOnlyHint: true },
			description: LIST_MY_TEST_WORK_DESCRIPTION,
			inputSchema: listMyWorkSchema,
		},
		(input) =>
			safeToolCall(async () => {
				const { runs, ...rest } = await client.testRuns.listMyWork(input);
				return jsonResult({
					...rest,
					runs: runs.map((run) => ({
						...run,
						url: runUrl(context.siteUrl, run.projectId, run.runId),
					})),
				});
			})
	);
	server.registerTool(
		"get_test_run",
		{
			annotations: { readOnlyHint: true },
			description: GET_TEST_RUN_DESCRIPTION,
			inputSchema: getTestRunInput,
		},
		(input) => safeToolCall(() => getTestRun(client, context, input))
	);
}
