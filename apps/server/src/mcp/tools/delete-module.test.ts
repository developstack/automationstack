import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";

import { registerDeleteModuleTool } from "./delete-module";
import type { ApiClient, ToolResult } from "./tool-helpers";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const PAY = "22222222-2222-4222-8222-222222222222";
const REFUND = "33333333-3333-4333-8333-333333333333";
const PARTIAL = "44444444-4444-4444-8444-444444444444";
const EMPTY = "55555555-5555-4555-8555-555555555555";

const node = (
	id: string,
	name: string,
	parentId: string | null,
	children: unknown[] = []
) => ({ children, id, name, parentId });

/** 支付 > 退款 > 部分退款，共 3 条用例；「空模块」没有内容。 */
const TREE = [
	node(PAY, "支付", null, [
		node(REFUND, "退款", PAY, [node(PARTIAL, "部分退款", REFUND)]),
	]),
	node(EMPTY, "空模块", null),
];
const COVERAGE = { modules: [{ caseCount: 3, moduleId: PAY }] };

function callTool(
	input: { deleteContents?: boolean; moduleId: string },
	remove = vi.fn().mockResolvedValue({ id: input.moduleId })
) {
	let handler: ((value: object) => Promise<ToolResult>) | undefined;
	const server = {
		registerTool: (_name: string, _config: unknown, tool: typeof handler) => {
			handler = tool;
		},
	} as unknown as McpServer;
	registerDeleteModuleTool(server, {
		modules: { remove, tree: vi.fn().mockResolvedValue(TREE) },
		projectStats: { coverage: vi.fn().mockResolvedValue(COVERAGE) },
	} as unknown as ApiClient);
	if (handler === undefined) {
		throw new Error("delete_module 没有注册");
	}
	return { remove, result: handler({ projectId: PROJECT_ID, ...input }) };
}

const textOf = async (result: Promise<ToolResult>) =>
	(await result).content[0]?.text ?? "";

describe("delete_module：MCP 删除一个模块", () => {
	it("空模块：直接删除", async () => {
		const { remove, result } = callTool({ moduleId: EMPTY });
		expect(JSON.parse(await textOf(result))).toEqual({
			deleted: { id: EMPTY, name: "空模块" },
			deletedCaseCount: 0,
			deletedSubmoduleCount: 0,
		});
		expect(remove).toHaveBeenCalledWith({ id: EMPTY });
	});

	it.each([undefined, false])(
		"模块不为空，deleteContents 是 %s：不删除，报告所有层级的数量",
		async (deleteContents) => {
			const { remove, result } = callTool({ deleteContents, moduleId: PAY });
			expect((await result).isError).toBe(true);
			expect(await textOf(result)).toContain("2 个子模块和 3 条用例");
			expect(remove).not.toHaveBeenCalled();
		}
	);

	it("只有子模块、没有用例：也要确认", async () => {
		const { remove, result } = callTool({ moduleId: REFUND });
		expect(await textOf(result)).toContain("1 个子模块和 0 条用例");
		expect(remove).not.toHaveBeenCalled();
	});

	it("确认后删除，返回一起删除的数量", async () => {
		const { remove, result } = callTool({
			deleteContents: true,
			moduleId: PAY,
		});
		expect(JSON.parse(await textOf(result))).toEqual({
			deleted: { id: PAY, name: "支付" },
			deletedCaseCount: 3,
			deletedSubmoduleCount: 2,
		});
		expect(remove).toHaveBeenCalledTimes(1);
	});

	it("模块不在这个项目中：不删除", async () => {
		const { remove, result } = callTool({
			deleteContents: true,
			moduleId: PROJECT_ID,
		});
		expect(await textOf(result)).toContain("模块不存在或不属于该项目");
		expect(remove).not.toHaveBeenCalled();
	});

	it("有用例被测试任务使用：返回服务端的原因", async () => {
		const { result } = callTool(
			{ deleteContents: true, moduleId: PAY },
			vi.fn().mockRejectedValue(new Error("被 1 个测试任务引用，无法删除"))
		);
		expect((await result).isError).toBe(true);
		expect(await textOf(result)).toContain("被 1 个测试任务引用");
	});
});
