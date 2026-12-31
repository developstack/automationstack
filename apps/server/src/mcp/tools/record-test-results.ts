import { testRunStepResultSchema } from "@automationstack/api/schemas/test-run";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
	type ApiClient,
	jsonResult,
	safeToolCall,
	type ToolResult,
} from "./tool-helpers";

export const RECORD_RESULTS_MAX_CASES = 50;

const RECORD_TEST_RESULTS_DESCRIPTION =
	"Write the verdicts (判定) of one or more cases in a test run (测试任务): " +
	"passed, failed, blocked or skipped. The verdicts count in the test report " +
	"immediately, with the owner of the API token as the executor and MCP as the " +
	"source. No confirmation by the user is necessary. " +
	"Record only what you saw when you executed the test, or what the user told " +
	"you. Never record passed because you read the case or the code. If you " +
	"could not execute a case, use blocked (with the reason) or skipped. " +
	"First read the cases with get_test_run; use its runCaseId, caseVersion and " +
	"stepId. For each case give one of these: " +
	"(1) steps: one verdict for each step. A failed or blocked step must have " +
	"actualResult. A step that you leave out is recorded as skipped, but a step " +
	"with attachments must have a verdict. The result of the case comes from its " +
	"steps: failed, then blocked, then passed, then skipped. " +
	"(2) result: one verdict for the whole case. If the case has steps, use it " +
	"only for passed or skipped; it applies to every step. If the case has no " +
	"steps, failed and blocked must have a comment. " +
	"A case that already has a verdict is rejected unless overwrite is true. Set " +
	"overwrite only when the user asks for a retest or a correction. " +
	"The run must be reviewed first; a run in pending_review, submitted or " +
	"voided is rejected. Attach evidence with create_run_screenshot_upload " +
	"before or after this call. Each case is saved separately. " +
	"Returns {recorded: [{runCaseId, name, result}], rejected: [{runCaseId, " +
	"error}], runStatus}. Correct the rejected cases and send only those again.";

const caseResultSchema = z.object({
	caseVersion: z
		.number()
		.int()
		.positive()
		.describe("caseVersion of the case that you tested (from get_test_run)."),
	comment: z
		.string()
		.optional()
		.describe("Reason or note. Only for a case without steps."),
	result: testRunStepResultSchema
		.optional()
		.describe("Verdict for the whole case. Do not give it with steps."),
	runCaseId: z.uuid().describe("runCaseId from get_test_run."),
	steps: z
		.array(
			z.object({
				actualResult: z
					.string()
					.optional()
					.describe("What happened. Required for failed and blocked."),
				result: testRunStepResultSchema,
				stepId: z.string().min(1).describe("stepId from get_test_run."),
			})
		)
		.min(1)
		.optional()
		.describe("Verdict for each step. Do not give it with result."),
});

const recordResultsInput = {
	overwrite: z
		.boolean()
		.optional()
		.describe("Replace verdicts that exist already (default false)."),
	results: z.array(caseResultSchema).min(1).max(RECORD_RESULTS_MAX_CASES),
	runId: z.uuid().describe("Id of the test run."),
};

type CaseResultInput = z.infer<typeof caseResultSchema>;
type RecordResultsInput = z.infer<z.ZodObject<typeof recordResultsInput>>;
type RunCaseItem = Awaited<
	ReturnType<ApiClient["testRuns"]["get"]>
>["cases"][number];

const needsReason = (result: CaseResultInput["result"]) =>
	result === "failed" || result === "blocked";

/** 服务端不检查的规则：判定的形式，以及不覆盖已有的结论。 */
function findProblem(
	input: CaseResultInput,
	item: RunCaseItem,
	overwrite: boolean
): string | null {
	const { runCase, testCase } = item;
	if ((input.steps === undefined) === (input.result === undefined)) {
		return "steps 和 result 必须提供一个，并且只能提供一个";
	}
	if (input.caseVersion !== testCase.currentVersion) {
		return `用例已被改到 v${testCase.currentVersion}，请用 get_test_run 重新读取并重新测试`;
	}
	if (runCase.result !== "untested" && !overwrite) {
		return `用例已有结论（${runCase.result}）。用户要求重测或更正时，把 overwrite 设为 true`;
	}
	if (!needsReason(input.result)) {
		return null;
	}
	if (testCase.steps.length > 0) {
		return "用例有步骤，失败或阻塞必须用 steps 指出是哪一步";
	}
	return input.comment?.trim() ? null : "失败或阻塞必须填写 comment";
}

async function saveResult(
	client: ApiClient,
	input: CaseResultInput,
	{ testCase }: RunCaseItem
) {
	const { caseVersion, comment, result, runCaseId } = input;
	if (result !== undefined && testCase.steps.length === 0) {
		return await client.testRuns.setResult({
			comment: comment?.trim() || null,
			result,
			runCaseId,
		});
	}
	const steps =
		result === undefined
			? (input.steps ?? []).map((step) => ({
					...step,
					actualResult: step.actualResult ?? null,
				}))
			: testCase.steps.map(({ id }) => ({
					actualResult: null,
					result,
					stepId: id,
				}));
	return await client.testRuns.saveStepResults({
		caseVersion,
		runCaseId,
		steps,
	});
}

type SavedResult = Awaited<ReturnType<typeof saveResult>>;

/** 检查并保存一条用例。不能保存时返回原因，其他用例继续保存。 */
async function trySaveResult(
	client: ApiClient,
	input: CaseResultInput,
	item: RunCaseItem | undefined,
	overwrite: boolean
): Promise<{ error: string } | { name: string; saved: SavedResult }> {
	if (item === undefined) {
		return { error: "用例不属于该测试任务" };
	}
	const problem = findProblem(input, item, overwrite);
	if (problem !== null) {
		return { error: problem };
	}
	try {
		const saved = await saveResult(client, input, item);
		return { name: item.testCase.name, saved };
	} catch (error) {
		return { error: error instanceof Error ? error.message : String(error) };
	}
}

async function recordTestResults(
	client: ApiClient,
	{ overwrite = false, results, runId }: RecordResultsInput
): Promise<ToolResult> {
	const { cases, run } = await client.testRuns.get({ runId });
	const itemById = new Map(cases.map((item) => [item.runCase.id, item]));
	const recorded: { name: string; result: string; runCaseId: string }[] = [];
	const rejected: { error: string; runCaseId: string }[] = [];
	const savedIds = new Set<string>();
	let runStatus = run.status;
	for (const input of results) {
		const { runCaseId } = input;
		if (savedIds.has(runCaseId)) {
			rejected.push({
				error: "同一条用例在一次调用中只能提交一次",
				runCaseId,
			});
			continue;
		}
		// 逐条保存：每次保存都锁定同一个测试任务，并行没有好处。
		// biome-ignore lint/performance/noAwaitInLoops: 见上一行
		const outcome = await trySaveResult(
			client,
			input,
			itemById.get(runCaseId),
			overwrite
		);
		if ("error" in outcome) {
			rejected.push({ error: outcome.error, runCaseId });
			continue;
		}
		savedIds.add(runCaseId);
		runStatus = outcome.saved.run.status;
		recorded.push({
			name: outcome.name,
			result: outcome.saved.runCase.result,
			runCaseId,
		});
	}
	const output = jsonResult({ recorded, rejected, runStatus });
	return recorded.length === 0 ? { ...output, isError: true } : output;
}

/** 写入测试任务中用例的结论。检查规则与网页相同，来源记为 MCP。 */
export function registerRecordTestResultsTool(
	server: McpServer,
	client: ApiClient
): void {
	server.registerTool(
		"record_test_results",
		{
			description: RECORD_TEST_RESULTS_DESCRIPTION,
			inputSchema: recordResultsInput,
		},
		(input) => safeToolCall(() => recordTestResults(client, input))
	);
}
