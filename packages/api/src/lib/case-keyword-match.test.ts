import { expect, it } from "vitest";

import { findCaseKeywordMatch } from "./case-keyword-match";

const LINK = "[@登录成功](case:3f2b8c1e-5d47-4a90-9c36-1e7a2b4d6f80)";

const TEST_CASE = {
	name: "Tab 活动数量",
	preconditions: `先执行 ${LINK}`,
	steps: [
		{ expected: "显示列表", id: "s1", step: "打开首页" },
		{
			expected: `${"前".repeat(30)}活动结束${"后".repeat(60)}`,
			id: "s2",
			step: "![截图](attachment:abc) 点击 Coupon",
		},
	],
};

it.each([
	["名称包含全部词", "tab 数量", null],
	["没有词", "  ", null],
	["没有匹配", "退款", null],
	[
		"前置条件中的链接显示为文字",
		"登录",
		{ excerpt: "先执行 @登录成功", field: "preconditions", stepNumber: null },
	],
	[
		"步骤中的图片不显示，不区分大小写",
		"数量 coupon",
		{ excerpt: "点击 Coupon", field: "step", stepNumber: 2 },
	],
	[
		"长文字只保留匹配位置附近的部分",
		"活动结束",
		{
			excerpt: `…${"前".repeat(16)}活动结束${"后".repeat(40)}…`,
			field: "expected",
			stepNumber: 2,
		},
	],
])("%s", (_name, keyword, expected) => {
	expect(findCaseKeywordMatch(TEST_CASE, keyword)).toEqual(expected);
});
