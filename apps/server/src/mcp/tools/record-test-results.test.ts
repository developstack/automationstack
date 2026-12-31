import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { registerRecordTestResultsTool } from "./record-test-results";
import type { ApiClient, ToolResult } from "./tool-helpers";

const STEPS = [{ id: "s1" }, { id: "s2" }];

function runCase(id: string, steps: { id: string }[], result = "untested") {
	return {
		runCase: { id, result },
		testCase: { currentVersion: 3, name: `用例 ${id}`, steps },
	};
}

const DETAIL = {
	cases: [
		runCase("a", STEPS),
		runCase("b", []),
		runCase("done", STEPS, "passed"),
	],
	run: { status: "ready" },
};

const saved = (result: string) => ({
	run: { status: "in_progress" },
	runCase: { result },
});
const saveStepResults = vi.fn();
const setResult = vi.fn();

async function record(results: Record<string, unknown>[], overwrite?: boolean) {
	const registerTool = vi.fn();
	registerRecordTestResultsTool(
		{ registerTool } as unknown as McpServer,
		{
			testRuns: {
				get: () => Promise.resolve(DETAIL),
				saveStepResults,
				setResult,
			},
		} as unknown as ApiClient
	);
	const result: ToolResult = await registerTool.mock.calls[0]?.[2]({
		overwrite,
		results: results.map((item) => ({ caseVersion: 3, ...item })),
		runId: "r1",
	});
	return {
		...JSON.parse(result.content[0]?.text ?? ""),
		isError: result.isError ?? false,
	};
}

beforeEach(() => {
	vi.resetAllMocks();
	saveStepResults.mockResolvedValue(saved("failed"));
	setResult.mockResolvedValue(saved("blocked"));
});

describe("record_test_results：写入结论", () => {
	it("按步骤写入，返回服务端算出的结论", async () => {
		const steps = [
			{ result: "passed", stepId: "s1" },
			{ actualResult: "报错", result: "failed", stepId: "s2" },
		];
		expect(await record([{ runCaseId: "a", steps }])).toEqual({
			isError: false,
			recorded: [{ name: "用例 a", result: "failed", runCaseId: "a" }],
			rejected: [],
			runStatus: "in_progress",
		});
		expect(saveStepResults).toHaveBeenCalledWith({
			caseVersion: 3,
			runCaseId: "a",
			steps: [{ ...steps[0], actualResult: null }, steps[1]],
		});
	});

	it.each(["passed", "skipped"])(
		"整条用例 %s：写入每个步骤",
		async (result) => {
			await record([{ result, runCaseId: "a" }]);
			expect(saveStepResults).toHaveBeenCalledWith({
				caseVersion: 3,
				runCaseId: "a",
				steps: STEPS.map(({ id }) => ({
					actualResult: null,
					result,
					stepId: id,
				})),
			});
		}
	);

	it("没有步骤的用例：直接写入整条结论和说明", async () => {
		await record([
			{ comment: " 环境不可用 ", result: "blocked", runCaseId: "b" },
		]);
		expect(setResult).toHaveBeenCalledWith({
			comment: "环境不可用",
			result: "blocked",
			runCaseId: "b",
		});
	});

	it.each([
		["没有判定", { runCaseId: "a" }, "必须提供一个"],
		[
			"同时提供 steps 和 result",
			{
				result: "passed",
				runCaseId: "a",
				steps: [{ result: "passed", stepId: "s1" }],
			},
			"只能提供一个",
		],
		[
			"版本已变",
			{ caseVersion: 2, result: "passed", runCaseId: "a" },
			"用例已被改到 v3",
		],
		["已有结论", { result: "failed", runCaseId: "done" }, "用例已有结论"],
		[
			"有步骤但没有指出失败的步骤",
			{ result: "failed", runCaseId: "a" },
			"哪一步",
		],
		[
			"没有失败的原因",
			{ comment: " ", result: "failed", runCaseId: "b" },
			"必须填写 comment",
		],
		["不在任务中", { result: "passed", runCaseId: "x" }, "不属于该测试任务"],
	])("拒绝：%s", async (_name, input, message) => {
		const output = await record([input]);
		expect(output).toMatchObject({ isError: true, recorded: [] });
		expect(output.rejected[0].error).toContain(message);
		expect(saveStepResults).not.toHaveBeenCalled();
		expect(setResult).not.toHaveBeenCalled();
	});

	it("overwrite 为 true 时替换已有的结论", async () => {
		await record([{ result: "skipped", runCaseId: "done" }], true);
		expect(saveStepResults).toHaveBeenCalledTimes(1);
	});

	it("一条失败不影响其他用例，重复的用例只保存一次", async () => {
		saveStepResults.mockRejectedValue(new Error("尚未评审完成"));
		const output = await record([
			{ result: "passed", runCaseId: "a" },
			{ result: "passed", runCaseId: "b" },
			{ result: "skipped", runCaseId: "b" },
		]);
		expect(output.isError).toBe(false);
		expect(output.recorded).toHaveLength(1);
		expect(output.rejected).toEqual([
			{ error: "尚未评审完成", runCaseId: "a" },
			{ error: "同一条用例在一次调用中只能提交一次", runCaseId: "b" },
		]);
	});
});
