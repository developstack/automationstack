import {
	MAX_ATTACHMENT_BYTES,
	UPLOAD_URL_TTL_SECONDS,
} from "@automationstack/api/lib/attachment-policy";
import { CASE_IMAGE_CONTENT_TYPES } from "@automationstack/api/lib/case-attachment-policy";
import { MAX_FILE_NAME_LENGTH } from "@automationstack/api/schemas/case-attachment";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { type ApiClient, jsonResult, safeToolCall } from "./tool-helpers";
import { curlCommand } from "./upload-command";

const CREATE_RUN_SCREENSHOT_UPLOAD_DESCRIPTION =
	"Step 1 of 2 to add an image to the actual result (实际结果) of ONE step in a " +
	"test run (测试任务): get an upload URL. Use it when the user wants to attach " +
	"evidence of a test. For the action or expected screenshots of the case " +
	"itself, use create_screenshot_upload instead. " +
	"Tool arguments cannot contain image bytes, so the image must be a local " +
	"file. Get runCaseId and stepId from get_test_run. Then set the shell " +
	"variable FILE to the path of the local file, run the returned curl command, " +
	"and call attach_run_screenshot with the returned storageKey. The image is " +
	"not visible before that call. " +
	"The upload URL accepts only the declared type and size and expires after " +
	"expiresInSeconds. Call this tool one time for each image. " +
	"Limits: png, jpeg or webp, at most 20 MB for each file, at most 20 " +
	"attachments for each step. A submitted or voided run is read-only. " +
	"Returns {storageKey, uploadUrl, method, headers, expiresInSeconds, curl}.";

const ATTACH_RUN_SCREENSHOT_DESCRIPTION =
	"Step 2 of 2 to add an image to the actual result (实际结果) of one step in a " +
	"test run: register the file that you uploaded with the curl command from " +
	"create_run_screenshot_upload. Use the same runCaseId and stepId. The image " +
	"goes after the existing attachments of the step. Each storageKey can be " +
	"registered one time only; if a call succeeded, do not repeat it. " +
	"This tool does not write a verdict. Write the verdict of the step with " +
	"record_test_results. No tool removes an attachment; the user can remove it " +
	"on the page. Attach only images that show this step of this test. " +
	"Returns {attachmentId, fileName, runCaseId, stepId}.";

const stepTarget = {
	runCaseId: z
		.uuid()
		.describe("runCaseId of the case in the run (from get_test_run)."),
	stepId: z
		.string()
		.min(1)
		.describe("stepId of the step (from get_test_run), not its number."),
};

const createUploadInput = {
	...stepTarget,
	contentType: z
		.enum(CASE_IMAGE_CONTENT_TYPES)
		.describe("Type of the local image file."),
	sizeBytes: z
		.number()
		.int()
		.positive()
		.max(MAX_ATTACHMENT_BYTES)
		.describe("Exact size of the local image file in bytes."),
};

const attachInput = {
	...stepTarget,
	fileName: z
		.string()
		.min(1)
		.max(MAX_FILE_NAME_LENGTH)
		.describe("Name to show for the image, for example 'login-error.png'."),
	storageKey: z
		.string()
		.min(1)
		.describe("storageKey from create_run_screenshot_upload."),
};

/** 给测试任务中一个步骤的实际结果添加图片，分两步：取得上传地址，然后登记文件。 */
export function registerRunScreenshotTools(
	server: McpServer,
	client: ApiClient
): void {
	server.registerTool(
		"create_run_screenshot_upload",
		{
			description: CREATE_RUN_SCREENSHOT_UPLOAD_DESCRIPTION,
			inputSchema: createUploadInput,
		},
		(input) =>
			safeToolCall(async () => {
				const { storageKey, uploadUrl } =
					await client.testRunAttachments.presignUpload({
						...input,
						kind: "screenshot",
					});
				return jsonResult({
					curl: curlCommand(input.contentType, uploadUrl),
					expiresInSeconds: UPLOAD_URL_TTL_SECONDS,
					headers: {
						"Content-Length": String(input.sizeBytes),
						"Content-Type": input.contentType,
					},
					method: "PUT",
					storageKey,
					uploadUrl,
				});
			})
	);
	server.registerTool(
		"attach_run_screenshot",
		{
			description: ATTACH_RUN_SCREENSHOT_DESCRIPTION,
			inputSchema: attachInput,
		},
		(input) =>
			safeToolCall(async () => {
				const { fileName, id, runCaseId, stepId } =
					await client.testRunAttachments.register({
						...input,
						kind: "screenshot",
					});
				return jsonResult({ attachmentId: id, fileName, runCaseId, stepId });
			})
	);
}
