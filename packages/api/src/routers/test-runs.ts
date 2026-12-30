import { getTestRunDetail } from "@automationstack/db/repositories/test-run-detail-repository";
import { TEST_RUN_MAX_PAGE_SIZE } from "@automationstack/db/repositories/test-run-list-constants";
import {
	createTestRun,
	createTestRunFromFailed,
	updateTestRun,
} from "@automationstack/db/repositories/test-run-mutations-repository";
import { getTestRunReport } from "@automationstack/db/repositories/test-run-report-repository";
import {
	markTestRunReviewed,
	submitTestRun,
	unmarkTestRunReviewed,
} from "@automationstack/db/repositories/test-run-transitions-repository";
import { listTestRuns } from "@automationstack/db/repositories/test-runs-repository";
import { z } from "zod";

import { protectedProcedure, requireProjectMember } from "../index";
import { getObjectStorage } from "../lib/object-storage";
import { requireRunMember } from "../lib/project-scope";
import { publishInvalidate } from "../lib/realtime-publish";
import { withDownloadUrls } from "../lib/run-attachment-urls";
import { rejectRunWrite, testRunErrors } from "../lib/test-run-errors";
import {
	markRunReviewedSchema,
	runIdSchema,
	testRunListScopeSchema,
	testRunStatusSchema,
} from "../schemas/test-run";
import { testRunCaseOrderProcedures } from "./test-run-case-order";
import { testRunEventProcedures } from "./test-run-events";
import { testRunExecutionProcedures } from "./test-run-execution";
import { testRunReportProcedures } from "./test-run-reports";
import { testRunStepAdoptionProcedures } from "./test-run-step-adoption";
import { testRunStepExecutionProcedures } from "./test-run-step-execution";
import { testRunUnlockProcedures } from "./test-run-unlock";
import { testRunVoidProcedures } from "./test-run-void";

const listTestRunsSchema = z.object({
	keyword: z.string().optional(),
	page: z.number().int().min(1).optional(),
	pageSize: z.number().int().min(1).max(TEST_RUN_MAX_PAGE_SIZE).optional(),
	projectId: z.uuid(),
	/** 不填时列出全部成员的测试任务。 */
	scope: testRunListScopeSchema.optional(),
	status: testRunStatusSchema.optional(),
});

const INVALID_ASSIGNEE_MESSAGE = "指派的人不是项目成员，或账号已停用";

const createTestRunSchema = z.object({
	assigneeId: z.uuid().optional(),
	caseIds: z.array(z.uuid()).min(1),
	description: z.string().nullable().optional(),
	name: z.string().min(1),
	projectId: z.uuid(),
});

const updateTestRunSchema = z.object({
	description: z.string().nullable().optional(),
	name: z.string().min(1).optional(),
	runId: z.uuid(),
});

const createFromFailedSchema = z.object({
	assigneeId: z.uuid().optional(),
	description: z.string().nullable().optional(),
	name: z.string().min(1),
	sourceRunId: z.uuid(),
});

const toSourceRunScope = (input: { sourceRunId: string }) => ({
	runId: input.sourceRunId,
});

export const testRunsRouter = {
	...testRunCaseOrderProcedures,
	...testRunEventProcedures,
	...testRunExecutionProcedures,
	...testRunReportProcedures,
	...testRunStepExecutionProcedures,
	...testRunStepAdoptionProcedures,
	...testRunUnlockProcedures,
	...testRunVoidProcedures,
	create: protectedProcedure
		.errors(testRunErrors)
		.input(createTestRunSchema)
		.use(requireProjectMember)
		.handler(async ({ context, errors, input }) => {
			const result = await createTestRun({
				assigneeId: input.assigneeId,
				caseIds: input.caseIds,
				createdBy: context.user.id,
				description: input.description,
				name: input.name,
				projectId: input.projectId,
			});
			if (result.kind === "empty-cases") {
				throw errors.BAD_REQUEST({ message: "请至少勾选一条用例" });
			}
			if (result.kind === "invalid-cases") {
				throw errors.BAD_REQUEST({
					message: `以下用例不存在或不属于该项目：${result.invalidCaseIds.join("、")}`,
				});
			}
			if (result.kind === "invalid-assignee") {
				throw errors.BAD_REQUEST({ message: INVALID_ASSIGNEE_MESSAGE });
			}
			publishInvalidate({
				action: "create",
				context,
				entity: "testRun",
				ids: [result.run.id],
				projectId: result.run.projectId,
			});
			return result.run;
		}),
	createFromFailed: protectedProcedure
		.errors(testRunErrors)
		.input(createFromFailedSchema)
		.use(requireRunMember, toSourceRunScope)
		.handler(async ({ context, errors, input }) => {
			const result = await createTestRunFromFailed({
				assigneeId: input.assigneeId,
				createdBy: context.user.id,
				description: input.description,
				name: input.name,
				sourceRunId: input.sourceRunId,
			});
			if (result.kind === "source-not-found") {
				throw errors.NOT_FOUND({ message: "源测试任务不存在" });
			}
			if (result.kind === "no-failed-cases" || result.kind === "empty-cases") {
				throw errors.BAD_REQUEST({ message: "该测试任务没有失败的用例" });
			}
			if (result.kind === "invalid-cases") {
				throw errors.BAD_REQUEST({ message: "源测试任务引用了已失效的用例" });
			}
			if (result.kind === "invalid-assignee") {
				throw errors.BAD_REQUEST({ message: INVALID_ASSIGNEE_MESSAGE });
			}
			publishInvalidate({
				action: "create",
				context,
				entity: "testRun",
				ids: [result.run.id],
				projectId: result.run.projectId,
			});
			return result.run;
		}),
	get: protectedProcedure
		.errors({ NOT_FOUND: {} })
		.input(runIdSchema)
		.use(requireRunMember)
		.handler(async ({ errors, input }) => {
			const detail = await getTestRunDetail(input.runId);
			if (!detail) {
				throw errors.NOT_FOUND({ message: "测试任务不存在" });
			}
			return detail;
		}),
	list: protectedProcedure
		.input(listTestRunsSchema)
		.use(requireProjectMember)
		.handler(({ context, input }) =>
			listTestRuns(input.projectId, {
				involving: input.scope && {
					scope: input.scope,
					userId: context.user.id,
				},
				keyword: input.keyword,
				page: input.page,
				pageSize: input.pageSize,
				status: input.status,
			})
		),
	markReviewed: protectedProcedure
		.errors(testRunErrors)
		.input(markRunReviewedSchema)
		.use(requireRunMember)
		.handler(async ({ context, errors, input }) => {
			const result = await markTestRunReviewed({
				actorId: context.user.id,
				comment: input.comment,
				runId: input.runId,
			});
			if (result.kind === "invalid-status") {
				throw errors.CONFLICT({
					message: "只有「待评审」的测试任务可以标记评审完成",
				});
			}
			if (result.kind !== "ok") {
				rejectRunWrite(result, errors);
			}
			publishInvalidate({
				action: "update",
				context,
				entity: "testRun",
				ids: [result.run.id],
				projectId: result.run.projectId,
			});
			return result.run;
		}),
	report: protectedProcedure
		.errors({ NOT_FOUND: {} })
		.input(runIdSchema)
		.use(requireRunMember)
		.handler(async ({ errors, input }) => {
			const report = await getTestRunReport(input.runId);
			if (!report) {
				throw errors.NOT_FOUND({ message: "测试任务不存在" });
			}
			// 失败和阻塞用例的附件随报告一起签发下载地址，页面不需要为每条用例另外请求附件列表
			const storage = await getObjectStorage();
			const failedAndBlockedCases = await Promise.all(
				report.failedAndBlockedCases.map(async (reportCase) => ({
					...reportCase,
					attachments: await withDownloadUrls(reportCase.attachments, storage),
				}))
			);
			return { ...report, failedAndBlockedCases };
		}),
	submit: protectedProcedure
		.errors(testRunErrors)
		.input(runIdSchema)
		.use(requireRunMember)
		.handler(async ({ context, errors, input }) => {
			const result = await submitTestRun({
				actorId: context.user.id,
				runId: input.runId,
			});
			if (result.kind === "not-found" || result.kind === "voided") {
				rejectRunWrite(result, errors);
			}
			if (result.kind === "invalid-status") {
				throw errors.CONFLICT({
					message: "测试任务尚未完成，不能提交报告",
				});
			}
			publishInvalidate({
				action: "update",
				context,
				entity: "testRun",
				ids: [result.run.id],
				projectId: result.run.projectId,
			});
			return {
				alreadySubmitted: result.kind === "already-submitted",
				run: result.run,
			};
		}),
	unmarkReviewed: protectedProcedure
		.errors(testRunErrors)
		.input(runIdSchema)
		.use(requireRunMember)
		.handler(async ({ context, errors, input }) => {
			const result = await unmarkTestRunReviewed({
				actorId: context.user.id,
				runId: input.runId,
			});
			if (result.kind === "invalid-status") {
				throw errors.CONFLICT({
					message: "只有「待测试」的测试任务可以撤销评审",
				});
			}
			if (result.kind === "has-results") {
				throw errors.CONFLICT({
					message: `该测试任务已有 ${result.concludedCount} 条结论，不能撤销评审`,
				});
			}
			if (result.kind !== "ok") {
				rejectRunWrite(result, errors);
			}
			publishInvalidate({
				action: "update",
				context,
				entity: "testRun",
				ids: [result.run.id],
				projectId: result.run.projectId,
			});
			return result.run;
		}),
	update: protectedProcedure
		.errors(testRunErrors)
		.input(updateTestRunSchema)
		.use(requireRunMember)
		.handler(async ({ context, errors, input }) => {
			const result = await updateTestRun(input);
			if (result.kind !== "ok") {
				rejectRunWrite(result, errors);
			}
			publishInvalidate({
				action: "update",
				context,
				entity: "testRun",
				ids: [result.run.id],
				projectId: result.run.projectId,
			});
			return result.run;
		}),
};
