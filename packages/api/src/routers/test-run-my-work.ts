import { listMyTestWork } from "@automationstack/db/repositories/my-test-work-repository";

import { protectedProcedure } from "../index";
import { seesAllProjects } from "../lib/project-access";
import { listMyWorkSchema } from "../schemas/test-run";

export const testRunMyWorkProcedures = {
	/** 指派给当前用户的未测用例。项目选填，所以由查询只返回用户可以进入的项目。 */
	listMyWork: protectedProcedure
		.input(listMyWorkSchema)
		.handler(({ context, input }) =>
			listMyTestWork({
				...input,
				seesAllProjects: seesAllProjects(context.user.role),
				userId: context.user.id,
			})
		),
};
