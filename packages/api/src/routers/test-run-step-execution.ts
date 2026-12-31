import {
	type StepVerdictWriteRejection,
	saveRunCaseStepResults,
} from "@automationstack/db/repositories/test-run-step-verdicts-repository";
import { z } from "zod";

import { protectedProcedure } from "../index";
import { requireRunCaseMember } from "../lib/project-scope";
import { publishInvalidate } from "../lib/realtime-publish";
import {
	REVIEW_PENDING_MESSAGE,
	rejectRunWrite,
	type TestRunErrorThrowers,
	testRunErrors,
} from "../lib/test-run-errors";
import { verdictSource } from "../lib/verdict-source";
import { testRunStepResultSchema } from "../schemas/test-run";

/** 一个步骤的判定和实际结果。实际结果必须和判定一起提交；失败和阻塞必须填写实际结果，由仓库层检查。 */
const stepVerdictSchema = z.object({
	actualResult: z.string().nullable(),
	result: testRunStepResultSchema,
	stepId: z.string().min(1),
});

export const saveStepResultsSchema = z.object({
	caseVersion: z.number().int().positive(),
	runCaseId: z.uuid(),
	steps: z
		.array(stepVerdictSchema)
		.refine(
			(steps) =>
				new Set(steps.map((step) => step.stepId)).size === steps.length,
			{ message: "同一个步骤不能提交两次判定" }
		),
});

type StepVerdict = z.infer<typeof stepVerdictSchema>;

export function splitStepVerdicts(steps: StepVerdict[]) {
	return {
		actualResults: Object.fromEntries(
			steps.flatMap((step) =>
				step.actualResult === null ? [] : [[step.stepId, step.actualResult]]
			)
		),
		judged: Object.fromEntries(steps.map((step) => [step.stepId, step.result])),
	};
}

/** 保存判定被拒绝时的错误。设为预期结果使用相同的规则，所以也使用这个函数。 */
export function throwStepVerdictRejection(
	rejection: StepVerdictWriteRejection,
	errors: TestRunErrorThrowers
): never {
	if (rejection.kind === "review-pending") {
		throw errors.CONFLICT({ message: REVIEW_PENDING_MESSAGE });
	}
	if (rejection.kind === "case-changed") {
		throw errors.CONFLICT({
			message: `用例已被改到 v${rejection.currentVersion}，请刷新后对着新步骤重新判定（你刚才的判定仍留在本机草稿里）`,
		});
	}
	if (rejection.kind === "no-steps") {
		throw errors.BAD_REQUEST({
			message: "该用例没有步骤，请直接给整条用例打结论",
		});
	}
	if (rejection.kind === "unknown-steps") {
		throw errors.BAD_REQUEST({
			message: `以下步骤不属于该用例：${rejection.stepIds.join("、")}`,
		});
	}
	if (rejection.kind === "actual-result-required") {
		throw errors.BAD_REQUEST({
			message: `步骤 ${rejection.stepNumbers.join("、")} 判为失败或阻塞，必须填写实际结果`,
		});
	}
	if (rejection.kind === "verdict-required") {
		throw errors.BAD_REQUEST({
			message: `步骤 ${rejection.stepNumbers.join("、")} 没有判定，不能保存实际结果，请先选择判定`,
		});
	}
	rejectRunWrite(rejection, errors);
}

export const testRunStepExecutionProcedures = {
	saveStepResults: protectedProcedure
		.errors(testRunErrors)
		.input(saveStepResultsSchema)
		.use(requireRunCaseMember)
		.handler(async ({ context, errors, input }) => {
			const result = await saveRunCaseStepResults({
				actorId: context.user.id,
				caseVersion: input.caseVersion,
				...splitStepVerdicts(input.steps),
				runCaseId: input.runCaseId,
				via: verdictSource(context.actor),
			});
			if (result.kind !== "ok") {
				throwStepVerdictRejection(result, errors);
			}
			publishInvalidate({
				action: "update",
				context,
				entity: "testRun",
				ids: [result.run.id],
				projectId: result.run.projectId,
			});
			return result;
		}),
};
