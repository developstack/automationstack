import { sql } from "drizzle-orm";

import { db } from "../index";
import { testCases } from "../schema/test-cases";

/**
 * 用例中使用过的标签，去重并排序。
 * 给出 moduleId 时只包含这个模块中直接放着的用例，不包含子模块中的用例。
 */
export async function listProjectCaseTags(
	projectId: string,
	moduleId?: string
): Promise<string[]> {
	const inModule =
		moduleId === undefined
			? sql``
			: sql`and ${testCases.moduleId} = ${sql.param(moduleId)}`;
	const result = await db.execute<{ tag: string }>(sql`
		select distinct tag
		from ${testCases}, jsonb_array_elements_text(${testCases.tags}) as tag
		where ${testCases.projectId} = ${sql.param(projectId)} ${inModule}
		order by tag
	`);
	return result.rows.map((row) => row.tag);
}
