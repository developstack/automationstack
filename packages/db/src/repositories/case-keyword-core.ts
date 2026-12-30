import { and, ilike, type SQL, sql } from "drizzle-orm";

import { testCases } from "../schema/test-cases";
import { keywordTerms } from "./case-keyword-terms";
import { containsPattern } from "./case-list-filter-core";

/** 只读取步骤的文字。步骤 id 和截图 id 不参加搜索。 */
function termInCase(term: string): SQL {
	const pattern = containsPattern(term);
	return sql`(${testCases.name} ilike ${pattern} or ${testCases.preconditions} ilike ${pattern} or exists (select 1 from jsonb_array_elements(${testCases.steps}) as item where item->>'step' ilike ${pattern} or item->>'expected' ilike ${pattern}))`;
}

/** 名称、前置条件、步骤或预期结果包含关键字。没有词时返回 undefined：不筛选。 */
export function caseKeywordCondition(keyword: string): SQL | undefined {
	return and(...keywordTerms(keyword).map(termInCase));
}

/** 排序：名称包含全部词的用例在前。没有词时返回空列表。 */
export function nameMatchFirst(keyword: string | undefined): SQL[] {
	const inName = and(
		...keywordTerms(keyword ?? "").map((term) =>
			ilike(testCases.name, containsPattern(term))
		)
	);
	return inName === undefined
		? []
		: [sql`case when ${inName} then 0 else 1 end`];
}
