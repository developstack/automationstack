import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { describe, expect, it, vi } from "vitest";

import { registerRunScreenshotTools } from "./run-screenshots";
import type { ApiClient, ToolResult } from "./tool-helpers";

const STEP = {
	runCaseId: "66666666-6666-4666-8666-666666666666",
	stepId: "s2",
};
const UPLOAD = { ...STEP, contentType: "image/png", sizeBytes: 2048 };
const REGISTER = { ...STEP, fileName: "报错.png", storageKey: "key-1" };
const UPLOAD_URL = "https://r2.example.test/put?sig=1&exp=300";

async function callTool(
	name: string,
	method: "presignUpload" | "register",
	api: ReturnType<typeof vi.fn>,
	input: Record<string, unknown>
): Promise<ToolResult> {
	const registerTool = vi.fn();
	registerRunScreenshotTools(
		{ registerTool } as unknown as McpServer,
		{ testRunAttachments: { [method]: api } } as unknown as ApiClient
	);
	const tool = registerTool.mock.calls.find(([key]) => key === name);
	return await tool?.[2](input);
}

const parsed = (result: ToolResult) =>
	JSON.parse(result.content[0]?.text ?? "");

describe("给测试任务的步骤添加图片", () => {
	it("create_run_screenshot_upload：返回上传命令和 storageKey", async () => {
		const presign = vi
			.fn()
			.mockResolvedValue({ storageKey: "key-1", uploadUrl: UPLOAD_URL });
		const result = await callTool(
			"create_run_screenshot_upload",
			"presignUpload",
			presign,
			UPLOAD
		);
		expect(presign).toHaveBeenCalledWith({ ...UPLOAD, kind: "screenshot" });
		expect(parsed(result)).toEqual({
			curl: `curl --fail --silent --show-error -X PUT -H 'Content-Type: image/png' --upload-file "$FILE" '${UPLOAD_URL}'`,
			expiresInSeconds: 300,
			headers: { "Content-Length": "2048", "Content-Type": "image/png" },
			method: "PUT",
			storageKey: "key-1",
			uploadUrl: UPLOAD_URL,
		});
	});

	it("attach_run_screenshot：登记文件，不返回存储信息", async () => {
		const register = vi
			.fn()
			.mockResolvedValue({ ...REGISTER, id: "a1", storageBackend: "r2" });
		const result = await callTool(
			"attach_run_screenshot",
			"register",
			register,
			REGISTER
		);
		expect(register).toHaveBeenCalledWith({ ...REGISTER, kind: "screenshot" });
		expect(parsed(result)).toEqual({
			attachmentId: "a1",
			fileName: "报错.png",
			...STEP,
		});
	});

	it.each([
		["create_run_screenshot_upload", "presignUpload", UPLOAD],
		["attach_run_screenshot", "register", REGISTER],
	] as const)("%s：把服务端的提示作为错误返回", async (name, method, input) => {
		const api = vi.fn().mockRejectedValue(new Error("测试任务已提交"));
		expect(await callTool(name, method, api, input)).toEqual({
			content: [{ text: "Error: 测试任务已提交", type: "text" }],
			isError: true,
		});
	});
});
