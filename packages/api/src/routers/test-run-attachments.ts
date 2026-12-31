import { reorderStepAttachments } from "@automationstack/db/repositories/test-run-attachment-order";
import {
	countStepAttachments,
	listAttachments,
	prepareAttachmentUpload,
	registerStepAttachment,
	removeAttachment,
} from "@automationstack/db/repositories/test-run-attachments-repository";
import {
	MAX_STEP_ATTACHMENTS,
	type StepAttachmentRejection,
} from "@automationstack/db/repositories/test-run-step-attachments-core";
import { z } from "zod";

import { protectedProcedure } from "../index";
import {
	throwAttachmentViolation,
	verifyUploadedObject,
} from "../lib/attachment-ingest";
import {
	buildAttachmentStorageKey,
	isAttachmentKeyOwnedBy,
	validateAttachmentUpload,
} from "../lib/attachment-policy";
import { getObjectStorage } from "../lib/object-storage";
import {
	requireRunAttachmentMember,
	requireRunCaseMember,
	requireRunMember,
} from "../lib/project-scope";
import { publishInvalidate } from "../lib/realtime-publish";
import {
	type TestRunAttachmentView,
	withDownloadUrls,
} from "../lib/run-attachment-urls";
import {
	CASE_ATTACHMENT_READ_ONLY_MESSAGE,
	isStepAttachmentRejection,
	throwStepAttachmentRejection,
} from "../lib/step-attachment-errors";
import {
	isRunWriteLock,
	type RunWriteRejection,
	rejectRunWrite,
	type TestRunErrorThrowers,
	testRunErrors,
} from "../lib/test-run-errors";

/**
 * 人工上传的附件都是步骤的实际附件：截图或录屏，必须指定步骤。
 * 整条用例的附件只来自自动化上传（/ingest/attachments/*），这里不能再上传。
 */
const actualAttachmentKindSchema = z.enum(["screenshot", "video"]);

const sizeBytesSchema = z.number().int().positive();

const MAX_STEP_ID_LENGTH = 64;

const stepIdSchema = z.string().min(1).max(MAX_STEP_ID_LENGTH);

const presignUploadSchema = z.object({
	contentType: z.string().min(1),
	kind: actualAttachmentKindSchema,
	runCaseId: z.uuid(),
	sizeBytes: sizeBytesSchema,
	stepId: stepIdSchema,
});

const registerSchema = z.object({
	fileName: z.string().min(1).max(255),
	kind: actualAttachmentKindSchema,
	runCaseId: z.uuid(),
	stepId: stepIdSchema,
	storageKey: z.string().min(1),
});

const reorderSchema = z.object({
	orderedIds: z.array(z.uuid()).min(1).max(MAX_STEP_ATTACHMENTS),
	runCaseId: z.uuid(),
	stepId: stepIdSchema,
});

const runCaseSchema = z.object({ runCaseId: z.uuid() });

const attachmentIdSchema = z.object({ attachmentId: z.uuid() });

type AttachmentWriteRejection =
	| RunWriteRejection
	| StepAttachmentRejection
	| { kind: "read-only" };

function rejectAttachmentWrite(
	rejection: AttachmentWriteRejection,
	errors: TestRunErrorThrowers,
	notFoundMessage: string
): never {
	if (isStepAttachmentRejection(rejection)) {
		throwStepAttachmentRejection(rejection, errors);
	}
	if (rejection.kind === "read-only") {
		throw errors.BAD_REQUEST({ message: CASE_ATTACHMENT_READ_ONLY_MESSAGE });
	}
	if (isRunWriteLock(rejection)) {
		rejectRunWrite(rejection, errors);
	}
	throw errors.NOT_FOUND({ message: notFoundMessage });
}

export const testRunAttachmentsRouter = {
	/** 一个测试任务中，每个步骤的实际附件数量。 */
	countBySteps: protectedProcedure
		.input(z.object({ runId: z.uuid() }))
		.use(requireRunMember)
		.handler(({ input }) => countStepAttachments(input.runId)),

	list: protectedProcedure
		.input(runCaseSchema)
		.use(requireRunCaseMember)
		.handler(async ({ input }): Promise<TestRunAttachmentView[]> => {
			const attachments = await listAttachments(input.runCaseId);
			return await withDownloadUrls(attachments, await getObjectStorage());
		}),

	presignUpload: protectedProcedure
		.errors(testRunErrors)
		.input(presignUploadSchema)
		.use(requireRunCaseMember)
		.handler(async ({ errors, input }) => {
			const storage = await getObjectStorage();
			const declared = validateAttachmentUpload(input);
			if (declared.kind !== "ok") {
				throwAttachmentViolation(declared, input, errors, "declared");
			}
			const prepared = await prepareAttachmentUpload(
				input.runCaseId,
				input.stepId
			);
			if (prepared.kind !== "ok") {
				rejectAttachmentWrite(prepared, errors, "用例行不存在");
			}
			const storageKey = buildAttachmentStorageKey(prepared.scope, input);
			const uploadUrl = await storage.uploads.presignUpload(storageKey, {
				contentLength: input.sizeBytes,
				contentType: input.contentType,
			});
			return { storageKey, uploadUrl };
		}),

	register: protectedProcedure
		.errors(testRunErrors)
		.input(registerSchema)
		.use(requireRunCaseMember)
		.handler(async ({ context, errors, input }) => {
			const storage = await getObjectStorage();
			const prepared = await prepareAttachmentUpload(input.runCaseId);
			if (prepared.kind !== "ok") {
				rejectAttachmentWrite(prepared, errors, "用例行不存在");
			}
			const verified = await verifyUploadedObject(
				{
					kind: input.kind,
					scope: prepared.scope,
					storage: storage.uploads,
					storageKey: input.storageKey,
				},
				errors
			);
			const result = await registerStepAttachment({
				contentType: verified.contentType,
				createdBy: context.user.id,
				fileName: input.fileName,
				isStorageKeyOwned: (scope) =>
					isAttachmentKeyOwnedBy(input.storageKey, scope),
				kind: input.kind,
				runCaseId: input.runCaseId,
				sizeBytes: verified.sizeBytes,
				stepId: input.stepId,
				storageBackend: storage.uploadBackend,
				storageKey: input.storageKey,
			});
			if (result.kind === "invalid-storage-key") {
				throw errors.BAD_REQUEST({ message: "storageKey 不属于该用例行" });
			}
			if (result.kind !== "registered") {
				// 不删除存储中的对象：storageKey 可能属于一个已经登记的附件（例如自动化上传的附件）
				rejectAttachmentWrite(result, errors, "用例行不存在");
			}
			publishInvalidate({
				action: "update",
				context,
				entity: "testRun",
				ids: [result.scope.runId],
				projectId: result.scope.projectId,
			});
			return result.attachment;
		}),

	remove: protectedProcedure
		.errors(testRunErrors)
		.input(attachmentIdSchema)
		.use(requireRunAttachmentMember)
		.handler(async ({ context, errors, input }) => {
			const storage = await getObjectStorage();
			const result = await removeAttachment(input.attachmentId);
			if (result.kind !== "removed") {
				rejectAttachmentWrite(result, errors, "附件不存在");
			}
			await storage.remove(result.attachment);
			publishInvalidate({
				action: "update",
				context,
				entity: "testRun",
				ids: [result.scope.runId],
				projectId: result.scope.projectId,
			});
			return { id: result.attachment.id };
		}),

	/** 改变一个步骤的实际附件的顺序。 */
	reorder: protectedProcedure
		.errors(testRunErrors)
		.input(reorderSchema)
		.use(requireRunCaseMember)
		.handler(async ({ context, errors, input }) => {
			const result = await reorderStepAttachments(input);
			if (result.kind === "invalid-set") {
				throw errors.CONFLICT({
					message: "实际附件已被其他人修改，请刷新后重新排序",
				});
			}
			if (result.kind !== "ok") {
				rejectAttachmentWrite(result, errors, "用例行不存在");
			}
			publishInvalidate({
				action: "update",
				context,
				entity: "testRun",
				ids: [result.scope.runId],
				projectId: result.scope.projectId,
			});
			return { orderedIds: input.orderedIds };
		}),

	// 没有配置 R2 时，文件存储在服务器本地，所以存储总是可用。保留这个接口，前端不需要改动。
	storageStatus: protectedProcedure.handler((): { configured: boolean } => ({
		configured: true,
	})),
};
