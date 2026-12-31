import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";

import { registerGetCaseTool } from "./get-case";
import type { ApiClient, ToolResult } from "./tool-helpers";

const CASE_ID = "44444444-4444-4444-8444-444444444444";
const LINKED_ID = "55555555-5555-4555-8555-555555555555";

const TEST_CASE = {
	currentVersion: 4,
	id: CASE_ID,
	name: "退款",
	preconditions: `先执行 [@登录](case:${LINKED_ID})`,
	projectId: "p1",
	steps: [
		{ expected: "成功", id: "s1", step: "点击退款" },
		{ expected: "到账", id: "s2", step: "查看余额" },
	],
};

const EXECUTION = {
	caseVersion: 3,
	comment: null,
	result: "failed",
	runName: "回归",
	stepResults: [
		{ actualResult: null, result: "passed", stepId: "s1" },
		{ actualResult: "没有到账", result: "failed", stepId: "s2" },
		{ actualResult: null, result: "blocked", stepId: "removed" },
	],
};

async function callTool(cases: Record<string, unknown>): Promise<ToolResult> {
	const registerTool = vi.fn();
	registerGetCaseTool(
		{ registerTool } as unknown as McpServer,
		{ cases } as unknown as ApiClient
	);
	return await registerTool.mock.calls[0]?.[2]({ caseId: CASE_ID });
}

const parsed = (result: ToolResult) =>
	JSON.parse(result.content[0]?.text ?? "");

describe("get_case：按 id 读取一条用例和它的关系", () => {
	it("返回正文、链接的用例、引用它的用例和最近执行中的问题步骤", async () => {
		const linked = { id: LINKED_ID, name: "登录" };
		const linkTargets = vi.fn().mockResolvedValue([linked]);
		const result = parsed(
			await callTool({
				get: vi.fn().mockResolvedValue(TEST_CASE),
				linkTargets,
				relations: vi.fn().mockResolvedValue({
					latestExecution: EXECUTION,
					referencedBy: [{ id: "c9", name: "对账" }],
				}),
			})
		);
		expect(linkTargets).toHaveBeenCalledWith({
			caseIds: [LINKED_ID],
			projectId: "p1",
		});
		expect(result).toMatchObject({
			currentVersion: 4,
			latestExecution: {
				caseVersion: 3,
				problems: [
					{ actualResult: "没有到账", result: "failed", step: "查看余额" },
					{ actualResult: null, result: "blocked", step: null },
				],
				result: "failed",
			},
			links: [linked],
			referencedBy: [{ name: "对账" }],
			steps: TEST_CASE.steps,
		});
		expect(result.latestExecution.stepResults).toBeUndefined();
	});

	it("没有链接、没有执行过：不查询链接，latestExecution 是 null", async () => {
		const linkTargets = vi.fn();
		const result = parsed(
			await callTool({
				get: vi.fn().mockResolvedValue({ ...TEST_CASE, preconditions: null }),
				linkTargets,
				relations: vi
					.fn()
					.mockResolvedValue({ latestExecution: null, referencedBy: [] }),
			})
		);
		expect(linkTargets).not.toHaveBeenCalled();
		expect(result).toMatchObject({ latestExecution: null, links: [] });
	});

	it("用例已删除：把服务端的提示作为错误返回", async () => {
		const result = await callTool({
			get: vi.fn().mockResolvedValue(TEST_CASE),
			relations: vi.fn().mockRejectedValue(new Error("用例不存在")),
		});
		expect(result).toMatchObject({
			content: [{ text: "Error: 用例不存在" }],
			isError: true,
		});
	});
});
