import { VOID_REASON_MAX_LENGTH } from "@automationstack/api/schemas/test-run";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { type ApiClient, jsonResult, safeToolCall } from "./tool-helpers";

const CREATE_TEST_RUN_DESCRIPTION =
	"Create a test run (测试任务) in a project from a list of case ids, and " +
	"return the new run. A test run is one review and execution of a set of " +
	"cases. It does not change the cases in the case library. The new run " +
	"starts in pending_review and its cases are assigned to you. Find the case ids with search_cases or " +
	"read_cases. Duplicate ids are counted once. Each id must be a case of " +
	"this project; if not, nothing is created and the error lists the bad " +
	"ids. The run's URL is /projects/<projectId>/test-runs/<runId>. You must " +
	"be a member of the project.";

const createTestRunInput = {
	caseIds: z
		.array(z.uuid())
		.min(1)
		.describe("Ids of the cases to put in the run, in run order."),
	description: z
		.string()
		.optional()
		.describe("Optional description, shown on the run's detail page."),
	name: z.string().min(1).describe("Name of the test run."),
	projectId: z.uuid().describe("Id of the project."),
};

const ADD_CASES_TO_TEST_RUN_DESCRIPTION =
	"Add cases (追加用例) to an existing test run, and return the ids of the " +
	"new run cases, the case ids that were already in the run, and the run. " +
	"New cases go to the end of the run in the given order and start as " +
	"untested. They are assigned to the run's creator. A completed run goes back to in_progress. Find existing case ids " +
	"with search_cases or read_cases. To add new cases, first write them with " +
	"import_test_cases, then give the caseId values from its created[] result. " +
	"Duplicate ids are counted once. A case that is already in the run is " +
	"skipped. Each id must be a case of the run's project; if not, nothing is " +
	"added and the error lists the bad ids. Submitted and voided runs cannot " +
	"change. The runId is the last path segment of the run's URL " +
	"(/projects/<projectId>/test-runs/<runId>). You must be a member of the " +
	"project.";

const addCasesToTestRunInput = {
	caseIds: z
		.array(z.uuid())
		.min(1)
		.describe("Ids of the cases to add, in run order."),
	runId: z.uuid().describe("Id of the test run."),
};

const VOID_TEST_RUN_DESCRIPTION =
	"Void (作废) a test run that will not be finished, and return the voided run. " +
	"A voided run stays in the project as read-only history: no more verdicts, " +
	"added cases, edits, review or submit. Voiding is final and cannot be undone. " +
	"Only runs in pending_review, ready or in_progress can be voided; completed " +
	"and submitted runs cannot. Only the run's creator, a project owner or a " +
	"platform admin may void it. Confirm with the user before you call it. " +
	"The runId is the last path segment of the run's URL " +
	"(/projects/<projectId>/test-runs/<runId>).";

const voidTestRunInput = {
	reason: z
		.string()
		.max(VOID_REASON_MAX_LENGTH)
		.optional()
		.describe("Optional reason, shown on the run's detail page."),
	runId: z.uuid().describe("Id of the test run to void."),
};

export function registerTestRunTools(
	server: McpServer,
	client: ApiClient
): void {
	server.registerTool(
		"create_test_run",
		{
			description: CREATE_TEST_RUN_DESCRIPTION,
			inputSchema: createTestRunInput,
		},
		({ caseIds, description, name, projectId }) =>
			safeToolCall(async () =>
				jsonResult(
					await client.testRuns.create({
						caseIds,
						description: description ?? null,
						name,
						projectId,
					})
				)
			)
	);
	server.registerTool(
		"add_cases_to_test_run",
		{
			description: ADD_CASES_TO_TEST_RUN_DESCRIPTION,
			inputSchema: addCasesToTestRunInput,
		},
		({ caseIds, runId }) =>
			safeToolCall(async () => {
				const { addedRunCaseIds, run, skippedCaseIds } =
					await client.testRuns.addCases({ caseIds, runId });
				return jsonResult({ addedRunCaseIds, run, skippedCaseIds });
			})
	);
	server.registerTool(
		"void_test_run",
		{ description: VOID_TEST_RUN_DESCRIPTION, inputSchema: voidTestRunInput },
		({ reason, runId }) =>
			safeToolCall(async () =>
				jsonResult(
					await client.testRuns.void({ reason: reason ?? null, runId })
				)
			)
	);
}
