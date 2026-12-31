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

export const MY_WORK_MAX_PAGE_SIZE = 100;

/** 指派给当前用户的未测用例。全部条件选填。 */
export const listMyWorkSchema = z.object({
	moduleId: z
		.uuid()
		.optional()
		.describe("Keep only cases of this module and its child modules."),
	page: z.number().int().min(1).optional().describe("1-based page number."),
	pageSize: z
		.number()
		.int()
		.min(1)
		.max(MY_WORK_MAX_PAGE_SIZE)
		.optional()
		.describe("Cases per page (default 50)."),
	priority: z
		.array(z.enum(["P0", "P1", "P2", "P3"]))
		.optional()
		.describe("Keep only these priorities."),
	projectId: z
		.uuid()
		.optional()
		.describe("Restrict to one project. Default: all your projects."),
});
