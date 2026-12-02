import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";

import { registerTestRunTools } from "./test-runs";
import type { ApiClient, ToolResult } from "./tool-helpers";

const RUN_ID = "44444444-4444-4444-8444-444444444444";
const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const CASE_IDS = [
	"22222222-2222-4222-8222-222222222222",
	"33333333-3333-4333-8333-333333333333",
];

type ToolHandler = (input: Record<string, unknown>) => Promise<ToolResult>;

function registerAll(
	voidRun: ReturnType<typeof vi.fn>,
	createRun: ReturnType<typeof vi.fn> = vi.fn()
) {
	const handlers = new Map<string, ToolHandler>();
	const server = {
		registerTool: (name: string, _config: unknown, toolHandler: ToolHandler) =>
			handlers.set(name, toolHandler),
	} as unknown as McpServer;
	const client = {
		testRuns: { create: createRun, void: voidRun },
	} as unknown as ApiClient;
	registerTestRunTools(server, client);
	return handlers;
}

function registerWith(voidRun: ReturnType<typeof vi.fn>) {
	const handler = registerAll(voidRun).get("void_test_run");
	if (handler === undefined) {
		throw new Error("void_test_run 没有注册");
	}
	return handler;
}

function createHandler(createRun: ReturnType<typeof vi.fn>) {
	const handler = registerAll(vi.fn(), createRun).get("create_test_run");
	if (handler === undefined) {
		throw new Error("create_test_run 没有注册");
	}
	return handler;
}

describe("create_test_run：MCP 新建测试任务，权限和用例由 testRuns.create 检查", () => {
	it("把项目、名称和用例交给 testRuns.create，返回新建的测试任务", async () => {
		const createRun = vi
			.fn()
			.mockResolvedValue({ id: RUN_ID, status: "pending_review" });
		const result = await createHandler(createRun)({
			caseIds: CASE_IDS,
			name: "回归测试",
			projectId: PROJECT_ID,
		});
		expect(createRun).toHaveBeenCalledWith({
			caseIds: CASE_IDS,
			description: null,
			name: "回归测试",
			projectId: PROJECT_ID,
		});
		expect(result.isError).toBeUndefined();
		expect(result.content[0]?.text).toContain('"status": "pending_review"');
	});

	it("用例不属于该项目或不是成员时，把服务端的提示作为错误返回", async () => {
		const createRun = vi
			.fn()
			.mockRejectedValue(new Error("以下用例不存在或不属于该项目：x"));
		const result = await createHandler(createRun)({
			caseIds: CASE_IDS,
			description: "说明",
			name: "回归测试",
			projectId: PROJECT_ID,
		});
		expect(createRun).toHaveBeenCalledWith(
			expect.objectContaining({ description: "说明" })
		);
		expect(result).toMatchObject({
			content: [{ text: "Error: 以下用例不存在或不属于该项目：x" }],
			isError: true,
		});
	});
});

describe("void_test_run：MCP 作废测试任务，权限由 testRuns.void 检查", () => {
	it("把 runId 和原因交给 testRuns.void，返回作废后的测试任务", async () => {
		const voidRun = vi.fn().mockResolvedValue({ id: RUN_ID, status: "voided" });
		const result = await registerWith(voidRun)({
			reason: "重复创建",
			runId: RUN_ID,
		});
		expect(voidRun).toHaveBeenCalledWith({ reason: "重复创建", runId: RUN_ID });
		expect(result.isError).toBeUndefined();
		expect(result.content[0]?.text).toContain('"status": "voided"');
	});

	it("没有权限或状态不允许时，把服务端的提示作为错误返回", async () => {
		const voidRun = vi
			.fn()
			.mockRejectedValue(new Error("已完成或已提交的测试任务不能作废"));
		const result = await registerWith(voidRun)({ runId: RUN_ID });
		expect(voidRun).toHaveBeenCalledWith({ reason: null, runId: RUN_ID });
		expect(result).toMatchObject({
			content: [{ text: "Error: 已完成或已提交的测试任务不能作废" }],
			isError: true,
		});
	});
});

it("测试任务不能删除，只能作废：只注册新建和作废两个工具", () => {
	expect([...registerAll(vi.fn()).keys()]).toEqual([
		"create_test_run",
		"void_test_run",
	]);
});
