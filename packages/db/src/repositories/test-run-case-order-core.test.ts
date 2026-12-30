import { describe, expect, it } from "vitest";

import { applyRunCaseOrder } from "./test-run-case-order-core";

describe("applyRunCaseOrder：只交换移动的用例占用的位置", () => {
	it.each([
		["all the cases", ["a", "b", "c"], ["c", "a", "b"], ["c", "a", "b"]],
		[
			"cases with other modules between them",
			["a", "x", "b", "y", "c"],
			["c", "a", "b"],
			["c", "x", "a", "y", "b"],
		],
		["a case that was removed", ["a", "b"], ["b", "gone", "a"], ["b", "a"]],
		["a case that was added", ["a", "b", "new"], ["b", "a"], ["b", "a", "new"]],
		["a repeated id", ["a", "b"], ["b", "b", "a"], ["b", "a"]],
		["no cases", ["a", "b"], [], ["a", "b"]],
	])("orders %s", (_name, current, ordered, expected) => {
		expect(applyRunCaseOrder(current, ordered)).toEqual(expected);
	});
});
