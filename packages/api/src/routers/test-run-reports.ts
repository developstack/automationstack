import { SYSTEM_SUBMITTER } from "@automationstack/db/repositories/test-run-report-list-constants";
import { listSubmittedReports } from "@automationstack/db/repositories/test-run-report-list-repository";
import { z } from "zod";

import { protectedProcedure, requireProjectMember } from "../index";

const KEYWORD_MAX_LENGTH = 200;

const submittedReportsSchema = z.object({
	/** 测试任务的创建人。 */
	creator: z.uuid().optional(),
	/** 执行过其中用例的人。 */
	executor: z.uuid().optional(),
	keyword: z.string().max(KEYWORD_MAX_LENGTH).optional(),
	page: z.number().int().min(1).optional(),
	projectId: z.uuid(),
	/** 只列出当前用户创建的、执行的，或两者之一。不填时列出全部。 */
	scope: z.enum(["created", "executed", "related"]).optional(),
	submittedBefore: z.date().optional(),
	submittedFrom: z.date().optional(),
	submitter: z.union([z.uuid(), z.literal(SYSTEM_SUBMITTER)]).optional(),
});

export const testRunReportProcedures = {
	/** 项目中已提交的测试报告，分页。 */
	submittedReports: protectedProcedure
		.input(submittedReportsSchema)
		.use(requireProjectMember)
		.handler(({ context, input: { projectId, scope, ...filter } }) =>
			listSubmittedReports(projectId, {
				...filter,
				involving: scope && { scope, userId: context.user.id },
			})
		),
};
