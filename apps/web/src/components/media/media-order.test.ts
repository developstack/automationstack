import { describe, expect, it } from "vitest";

import { moveItem } from "@/components/media/media-order";

describe("moveItem", () => {
	const items = ["a", "b", "c", "d"];

	it.each([
		["a", "c", ["b", "c", "a", "d"]],
		["d", "a", ["d", "a", "b", "c"]],
		["b", "c", ["a", "c", "b", "d"]],
	])("把 %s 移到 %s 的位置", (item, over, expected) => {
		expect(moveItem(items, item, over)).toEqual(expected);
	});

	it.each([
		["a", "a"],
		["x", "a"],
		["a", "x"],
	])("%s 移到 %s：返回原来的列表", (item, over) => {
		expect(moveItem(items, item, over)).toBe(items);
	});
});
