import { keywordTerms } from "@automationstack/db/repositories/case-keyword-terms";
import type { CaseStep } from "@automationstack/db/schema/test-cases";

import { caseLinksToText } from "./case-link-ref";

const IMAGE_PATTERN = /!\[[^\]]*\]\([^)]*\)/g;
const WHITESPACE_RUN = /\s+/g;

/** 匹配位置前后各保留这么多个字符。 */
const CONTEXT_BEFORE = 16;
const CONTEXT_AFTER = 40;

export interface CaseKeywordMatch {
	/** 匹配位置附近的一段文字。 */
	excerpt: string;
	field: "expected" | "preconditions" | "step";
	/** 第几个步骤，从 1 开始。匹配在前置条件中时为 null。 */
	stepNumber: number | null;
}

interface SearchedCase {
	name: string;
	preconditions: string | null;
	steps: readonly CaseStep[];
}

function excerptOf(text: string, term: string): string | null {
	const plain = caseLinksToText(text)
		.replace(IMAGE_PATTERN, " ")
		.replace(WHITESPACE_RUN, " ")
		.trim();
	const at = plain.toLowerCase().indexOf(term.toLowerCase());
	if (at === -1) {
		return null;
	}
	const start = Math.max(at - CONTEXT_BEFORE, 0);
	const end = Math.min(at + term.length + CONTEXT_AFTER, plain.length);
	return `${start > 0 ? "…" : ""}${plain.slice(start, end)}${end < plain.length ? "…" : ""}`;
}

function* bodyFields(testCase: SearchedCase) {
	yield {
		field: "preconditions" as const,
		stepNumber: null,
		text: testCase.preconditions ?? "",
	};
	for (const [index, { expected, step }] of testCase.steps.entries()) {
		const stepNumber = index + 1;
		yield { field: "step" as const, stepNumber, text: step };
		yield { field: "expected" as const, stepNumber, text: expected };
	}
}

/** 关键字在正文中的第一个匹配位置。名称已经包含全部词，或者没有词时，返回 null。 */
export function findCaseKeywordMatch(
	testCase: SearchedCase,
	keyword: string
): CaseKeywordMatch | null {
	const name = testCase.name.toLowerCase();
	const term = keywordTerms(keyword).find(
		(item) => !name.includes(item.toLowerCase())
	);
	if (term === undefined) {
		return null;
	}
	for (const { field, stepNumber, text } of bodyFields(testCase)) {
		const excerpt = excerptOf(text, term);
		if (excerpt !== null) {
			return { excerpt, field, stepNumber };
		}
	}
	return null;
}
