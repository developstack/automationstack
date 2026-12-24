import { unlockTestRun } from "@automationstack/db/repositories/test-run-transitions-repository";

import { protectedProcedure } from "../index";
import { requireRunMember } from "../lib/project-scope";
import { publishInvalidate } from "../lib/realtime-publish";
import { canUnlockTestRun } from "../lib/test-run-access";
import { rejectRunWrite, testRunErrors } from "../lib/test-run-errors";
import { runIdSchema } from "../schemas/test-run";

const UNLOCK_FORBIDDEN_MESSAGE = "只有管理员可以解锁测试任务";

export const testRunUnlockProcedures = {
	unlock: protectedProcedure
		.errors({ ...testRunErrors, FORBIDDEN: {} })
		.input(runIdSchema)
		.use(requireRunMember)
		.handler(async ({ context, errors, input }) => {
			if (!canUnlockTestRun(context.projectAccess)) {
				throw errors.FORBIDDEN({ message: UNLOCK_FORBIDDEN_MESSAGE });
			}
			const result = await unlockTestRun({
				actorId: context.user.id,
				runId: input.runId,
			});
			if (result.kind === "not-submitted") {
				throw errors.CONFLICT({
					message: "只有已提交的测试任务可以解锁",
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
};
