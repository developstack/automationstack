const WHITESPACE = /\s+/;

/** 一次搜索最多使用这么多个词。多余的词忽略。 */
export const MAX_KEYWORD_TERMS = 8;

/** 用空格分开的词。每个词都要匹配，位置可以不同。不引用数据库，网页也使用它。 */
export function keywordTerms(keyword: string): string[] {
	const terms = keyword.split(WHITESPACE).filter((term) => term !== "");
	return [...new Set(terms)].slice(0, MAX_KEYWORD_TERMS);
}
