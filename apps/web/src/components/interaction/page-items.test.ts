import { expect, it } from "vitest";

import { pageItems } from "@/components/interaction/page-items";

const S = "ellipsis-start";
const E = "ellipsis-end";

it.each([
	["只有 1 页", 1, 1, [1]],
	["不超过 7 页时显示全部页码", 4, 7, [1, 2, 3, 4, 5, 6, 7]],
	["靠近开头：前 5 页连续", 1, 10, [1, 2, 3, 4, 5, E, 10]],
	["靠近开头的最后一页", 4, 10, [1, 2, 3, 4, 5, E, 10]],
	["中间：当前页和两侧各一页", 5, 10, [1, S, 4, 5, 6, E, 10]],
	["中间偏后", 6, 10, [1, S, 5, 6, 7, E, 10]],
	["靠近结尾：后 5 页连续", 7, 10, [1, S, 6, 7, 8, 9, 10]],
	["最后一页", 10, 10, [1, S, 6, 7, 8, 9, 10]],
	["8 页时省略号至少代替两页", 5, 8, [1, S, 4, 5, 6, 7, 8]],
] as const)("%s：第 %i 页，共 %i 页", (_name, page, count, expected) => {
	const items = pageItems(page, count);
	expect(items).toEqual(expected);
	expect(items.length).toBeLessThanOrEqual(7);
});
