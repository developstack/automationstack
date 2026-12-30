import {
	listCaseLinkTargets,
	searchCasesByName,
} from "@automationstack/db/repositories/case-search-repository";

import { protectedProcedure, requireProjectMember } from "../index";
import {
	caseLinkOptionsSchema,
	caseLinkTargetsSchema,
} from "../schemas/case-link";

const OPTION_LIMIT = 10;

/** 用例正文中的用例链接（见 lib/case-link-ref.ts）。 */
export const caseLinkProcedures = {
	/** 输入 @ 后可以选择的用例。 */
	linkOptions: protectedProcedure
		.input(caseLinkOptionsSchema)
		.use(requireProjectMember)
		.handler(({ input }) =>
			searchCasesByName({ ...input, limit: OPTION_LIMIT })
		),
	/** 链接的用例现在的名称和状态。 */
	linkTargets: protectedProcedure
		.input(caseLinkTargetsSchema)
		.use(requireProjectMember)
		.handler(({ input }) =>
			listCaseLinkTargets(input.projectId, input.caseIds)
		),
};
