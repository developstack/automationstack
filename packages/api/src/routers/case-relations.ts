import {
	getLatestCaseExecution,
	listReferencingCases,
} from "@automationstack/db/repositories/case-relations-repository";
import { getTestCaseById } from "@automationstack/db/repositories/test-cases-repository";
import { z } from "zod";

import { protectedProcedure } from "../index";
import { requireCaseMember } from "../lib/project-scope";

export const caseRelationProcedures = {
	/** 引用这条用例的用例，以及最近一次有结论的执行。 */
	relations: protectedProcedure
		.errors({ NOT_FOUND: {} })
		.input(z.object({ id: z.uuid() }))
		.use(requireCaseMember, (input: { id: string }) => ({ caseId: input.id }))
		.handler(async ({ errors, input }) => {
			const testCase = await getTestCaseById(input.id);
			if (testCase === null || testCase.deletedAt !== null) {
				throw errors.NOT_FOUND({ message: "用例不存在" });
			}
			const [referencedBy, latestExecution] = await Promise.all([
				listReferencingCases(testCase.projectId, testCase.id),
				getLatestCaseExecution(testCase.id),
			]);
			return { latestExecution, referencedBy };
		}),
};
