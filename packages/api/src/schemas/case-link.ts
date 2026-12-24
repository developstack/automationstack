import { z } from "zod";

/** 一段正文最多查询这么多条链接的用例。超过的链接显示写入时的名称。 */
export const MAX_CASE_LINK_TARGETS = 100;

const MAX_KEYWORD_LENGTH = 200;

export const caseLinkOptionsSchema = z.object({
	/** 用例名称的一部分。空字符串返回最近更新的用例。 */
	keyword: z.string().max(MAX_KEYWORD_LENGTH),
	projectId: z.uuid(),
});

export const caseLinkTargetsSchema = z.object({
	caseIds: z.array(z.uuid()).min(1).max(MAX_CASE_LINK_TARGETS),
	projectId: z.uuid(),
});
