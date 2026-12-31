import { extractCaseLinkIds } from "@automationstack/api/lib/case-link-ref";
import { MAX_CASE_LINK_TARGETS } from "@automationstack/api/schemas/case-link";
import type { TestCase } from "@automationstack/db/schema/test-cases";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { toFullRow } from "./case-read-shape";
import {
	type ApiClient,
	jsonResult,
	safeToolCall,
	type ToolResult,
} from "./tool-helpers";

export const GET_CASE_DESCRIPTION =
	"Read ONE test case by id: its full body and what is around it. Use it to " +
	"follow a case link ([@name](case:<id>)) that you find in a body, or to read " +
	"a hit of search_cases. " +
	"Returns the fields of read_cases detail 'full', plus: currentVersion; " +
	"links[] (cases that this body links to: id, name, priority, status); " +
	"referencedBy[] (cases of the project whose body links to this one, at most " +
	"50); and latestExecution (the latest run result, voided test runs excluded, " +
	"or null if the case was never executed). latestExecution has result, " +
	"executedAt, caseVersion, runName, comment and problems[] (steps that did not " +
	"pass or have an actual result: step, result, actualResult). " +
	"Before you write new cases, use latestExecution to judge how far you can " +
	"trust an old case: a case that failed, or whose caseVersion is older than " +
	"currentVersion, can describe behavior that is no longer true. " +
	"To read many cases, use read_cases instead.";

type CaseRelations = Awaited<ReturnType<ApiClient["cases"]["relations"]>>;

function shapeExecution(
	{ steps }: TestCase,
	execution: CaseRelations["latestExecution"]
) {
	if (execution === null) {
		return null;
	}
	const { stepResults, ...rest } = execution;
	const textById = new Map(steps.map(({ id, step }) => [id, step]));
	const problems = stepResults
		.filter(
			({ actualResult, result }) => result !== "passed" || actualResult !== null
		)
		.map(({ actualResult, result, stepId }) => ({
			actualResult,
			result,
			// 执行之后删除的步骤没有文字
			step: textById.get(stepId) ?? null,
		}));
	return { ...rest, problems };
}

async function readLinks(client: ApiClient, testCase: TestCase) {
	const body = [
		testCase.preconditions ?? "",
		...testCase.steps.flatMap(({ expected, step }) => [step, expected]),
	].join("\n");
	const caseIds = extractCaseLinkIds(body).slice(0, MAX_CASE_LINK_TARGETS);
	return caseIds.length === 0
		? []
		: await client.cases.linkTargets({
				caseIds,
				projectId: testCase.projectId,
			});
}

async function getCase(client: ApiClient, id: string): Promise<ToolResult> {
	const [testCase, relations] = await Promise.all([
		client.cases.get({ id }),
		client.cases.relations({ id }),
	]);
	return jsonResult({
		...toFullRow(testCase),
		currentVersion: testCase.currentVersion,
		latestExecution: shapeExecution(testCase, relations.latestExecution),
		links: await readLinks(client, testCase),
		referencedBy: relations.referencedBy,
	});
}

export function registerGetCaseTool(
	server: McpServer,
	client: ApiClient
): void {
	server.registerTool(
		"get_case",
		{
			description: GET_CASE_DESCRIPTION,
			inputSchema: { caseId: z.uuid().describe("Id of the case.") },
		},
		({ caseId }) => safeToolCall(() => getCase(client, caseId))
	);
}
