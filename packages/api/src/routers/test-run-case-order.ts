import { reorderRunCases } from "@automationstack/db/repositories/test-run-case-order";
import { z } from "zod";

import { protectedProcedure } from "../index";
import { requireRunMember } from "../lib/project-scope";
import { publishInvalidate } from "../lib/realtime-publish";
import { rejectRunWrite, testRunErrors } from "../lib/test-run-errors";

const MIN_REORDERED_CASES = 2;

const reorderCasesSchema = z.object({
	runCaseIds: z.array(z.uuid()).min(MIN_REORDERED_CASES),
	runId: z.uuid(),
});

export const testRunCaseOrderProcedures = {
	/** 改变用例的顺序。顺序没有改变时，不通知其他人刷新。 */
	reorderCases: protectedProcedure
		.errors(testRunErrors)
		.input(reorderCasesSchema)
		.use(requireRunMember)
		.handler(async ({ context, errors, input }) => {
			const result = await reorderRunCases(input);
			if (result.kind !== "ok") {
				rejectRunWrite(result, errors);
			}
			if (result.changed) {
				publishInvalidate({
					action: "update",
					context,
					entity: "testRun",
					ids: [result.run.id],
					projectId: result.run.projectId,
				});
			}
			return { changed: result.changed };
		}),
};
