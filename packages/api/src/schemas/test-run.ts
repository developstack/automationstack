import { z } from "zod";

export const testRunStatusSchema = z.enum([
	"pending_review",
	"ready",
	"in_progress",
	"completed",
	"submitted",
	"voided",
]);

/** 列表范围：指派给我的、我创建的，或两者之一。 */
export const testRunListScopeSchema = z.enum([
	"assigned",
	"created",
	"related",
]);

export const testRunCaseResultSchema = z.enum([
	"untested",
	"passed",
	"failed",
	"blocked",
	"skipped",
]);

export const runIdSchema = z.object({ runId: z.uuid() });

export const VOID_REASON_MAX_LENGTH = 500;

/** 作废测试任务的输入。原因选填：空白的原因记为 null。 */
export const voidTestRunSchema = z.object({
	reason: z
		.string()
		.trim()
		.max(VOID_REASON_MAX_LENGTH)
		.nullable()
		.optional()
		.transform((reason) => reason || null),
	runId: z.uuid(),
});

export const updateTestRunSchema = z.object({
	description: z.string().nullable().optional(),
	name: z.string().min(1).optional(),
	runId: z.uuid(),
});

export const REVIEW_COMMENT_MAX_LENGTH = 2000;

/** 标记评审完成的输入。评审意见选填：空白的意见记为 null。 */
export const markRunReviewedSchema = z.object({
	comment: z
		.string()
		.trim()
		.max(REVIEW_COMMENT_MAX_LENGTH)
		.nullable()
		.optional()
		.transform((comment) => comment || null),
	runId: z.uuid(),
});

export const testRunStepResultSchema = z.enum([
	"passed",
	"failed",
	"blocked",
	"skipped",
]);
