import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";

import { registerTestWorkTools } from "./test-work";
import type { ApiClient, ToolResult } from "./tool-helpers";

const RUN = {
	description: null,
	id: "r1",
	name: "回归",
	projectId: "p1",
	status: "in_progress",
};
const URL_OF_RUN = "https://tests.example.com/projects/p1/test-runs/r1";

function runCase(id: string, assigneeId: string | null, result = "untested") {
	return {
		assignee: assigneeId === null ? null : { username: assigneeId },
		runCase: {
			assigneeId,
			comment: null,
			id,
			result,
			stepResults:
				result === "failed"
					? [{ actualResult: "报错", result: "failed", stepId: "s1" }]
					: [],
		},
		testCase: {
			currentVersion: 4,
			id: `case-${id}`,
			moduleName: "登录",
			name: id,
			preconditions: "已注册",
			priority: "P0",
			steps: [{ expected: "成功", id: "s1", screenshots: ["x"], step: "登录" }],
		},
	};
}

const DETAIL = {
	cases: [
		runCase("a", "me"),
		runCase("b", "me", "failed"),
		runCase("c", "other"),
		runCase("d", null),
		runCase("e", "me"),
	],
	run: RUN,
};

async function callTool(
	name: string,
	testRuns: Record<string, unknown>,
	input: Record<string, unknown>
) {
	const registerTool = vi.fn();
	registerTestWorkTools(
		{ registerTool } as unknown as McpServer,
		{
			testRunAttachments: {
				countBySteps: () =>
					Promise.resolve([{ count: 2, runCaseId: "b", stepId: "s1" }]),
			},
			testRuns,
		} as unknown as ApiClient,
		{ siteUrl: "https://tests.example.com", userId: "me" }
	);
	const tool = registerTool.mock.calls.find(([key]) => key === name);
	const result: ToolResult = await tool?.[2](input);
	return result;
}

const parsed = (result: ToolResult) =>
	JSON.parse(result.content[0]?.text ?? "");

const getRun = async (input: Record<string, unknown>) =>
	parsed(
		await callTool(
			"get_test_run",
			{ get: vi.fn().mockResolvedValue(DETAIL) },
			{ runId: "r1", ...input }
		)
	);

const namesOf = (page: { cases: { name: string }[] }) =>
	page.cases.map(({ name }) => name);

describe("list_my_test_work：指派给 Token 用户的未测用例", () => {
	it("把筛选条件交给 testRuns.listMyWork，并加上测试任务的链接", async () => {
		const listMyWork = vi.fn().mockResolvedValue({
			page: 1,
			pageSize: 50,
			runs: [{ cases: [], projectId: "p1", runId: "r1" }],
			total: 3,
		});
		const input = { priority: ["P0"], projectId: "p1" };
		const result = await callTool("list_my_test_work", { listMyWork }, input);
		expect(listMyWork).toHaveBeenCalledWith(input);
		expect(parsed(result)).toMatchObject({
			runs: [{ runId: "r1", url: URL_OF_RUN }],
			total: 3,
		});
	});
});

describe("get_test_run：读取测试任务的内容", () => {
	it.each([
		[undefined, ["a", "e"]],
		["mine", ["a", "b", "e"]],
		["all", ["a", "b", "c", "d", "e"]],
	])("范围 %s：返回 %j，进度按整个任务计算", async (scope, names) => {
		const page = await getRun({ scope });
		expect(namesOf(page)).toEqual(names);
		expect(page).toMatchObject({
			counts: { done: 1, total: 5 },
			mine: { done: 1, total: 3 },
			run: { url: URL_OF_RUN },
			total: names.length,
		});
	});

	it("分页", async () => {
		const page = await getRun({ page: 2, pageSize: 2, scope: "all" });
		expect(namesOf(page)).toEqual(["c", "d"]);
		expect(page.cases[0].caseVersion).toBe(4);
		expect(page.total).toBe(5);
	});

	it("步骤带有判定、实际结果和实际附件的数量，不返回截图", async () => {
		const page = await getRun({ scope: "mine" });
		expect(page.cases[1].steps).toEqual([
			{
				actualResult: "报错",
				attachmentCount: 2,
				expected: "成功",
				result: "failed",
				step: "登录",
				stepId: "s1",
			},
		]);
		expect(page.cases[0].steps).toEqual([
			{
				actualResult: null,
				attachmentCount: 0,
				expected: "成功",
				result: null,
				step: "登录",
				stepId: "s1",
			},
		]);
	});

	it("不是项目成员：把服务端的提示作为错误返回", async () => {
		const get = vi.fn().mockRejectedValue(new Error("你不是该项目的成员"));
		expect(
			await callTool("get_test_run", { get }, { runId: "r1" })
		).toMatchObject({
			content: [{ text: "Error: 你不是该项目的成员" }],
			isError: true,
		});
	});
});
