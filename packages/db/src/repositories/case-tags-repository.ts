import { sql } from "drizzle-orm";

import { db } from "../index";
import { testCases } from "../schema/test-cases";

/**
 * 用例中使用过的标签，去重并排序。
 * 给出 moduleId 时包含这个模块和它的全部子模块中的用例，不包含上级模块中的用例。
 */
export async function listProjectCaseTags(
	projectId: string,
	moduleId?: string
): Promise<string[]> {
	const inModule =
		moduleId === undefined
			? sql``
			: sql`and ${testCases.moduleId} in (
				with recursive subtree as (
					select id from modules where id = ${sql.param(moduleId)}
					union all
					select m.id from modules m inner join subtree s on m.parent_id = s.id
				)
				select id from subtree
			)`;
	const result = await db.execute<{ tag: string }>(sql`
		select distinct tag
		from ${testCases}, jsonb_array_elements_text(${testCases.tags}) as tag
		where ${testCases.projectId} = ${sql.param(projectId)}
			and ${testCases.deletedAt} is null ${inModule}
		order by tag
	`);
	return result.rows.map((row) => row.tag);
}
