import {
	type CaseKeywordMatch,
	findCaseKeywordMatch,
} from "@automationstack/api/lib/case-keyword-match";
import type { TestCase } from "@automationstack/db/schema/test-cases";

function matchLabel({ field, stepNumber }: CaseKeywordMatch): string {
	switch (field) {
		case "preconditions":
			return "前置条件";
		case "step":
			return `步骤 ${stepNumber}`;
		default:
			return `步骤 ${stepNumber} 的预期结果`;
	}
}

/** 名称中没有关键字时，显示关键字在正文中的位置和附近的文字。 */
export function CaseMatchHint({
	keyword,
	testCase,
}: {
	keyword: string;
	testCase: TestCase;
}) {
	const match = findCaseKeywordMatch(testCase, keyword);
	if (match === null) {
		return null;
	}
	return (
		<p className="line-clamp-1 break-all text-muted-foreground text-xs">
			{`${matchLabel(match)}：${match.excerpt}`}
		</p>
	);
}
