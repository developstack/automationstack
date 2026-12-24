import { describe, expect, it } from "vitest";

import {
	isFilteredRunSearch,
	testRunListInput,
	testRunsSearchSchema,
} from "@/components/test-runs/test-runs-search";

describe("testRunsSearchSchema", () => {
	it.each([
		["页码为 0", 0],
		["页码是负数", -1],
		["页码不是整数", 1.5],
		["页码不是数字", "abc"],
	])("%s：忽略页码，显示第 1 页", (_name, runPage) => {
		expect(testRunsSearchSchema.parse({ runPage })).toEqual({
			runPage: undefined,
		});
	});

	it("合法的页码原样保留", () => {
		expect(testRunsSearchSchema.parse({ runPage: 3 })).toEqual({ runPage: 3 });
	});

	it.each([
		[50, 50],
		[30, undefined],
		["20", undefined],
	])("每页条数 %o 读成 %o：不是可以选择的值时使用默认值", (input, expected) => {
		expect(testRunsSearchSchema.parse({ runPageSize: input })).toEqual({
			runPageSize: expected,
		});
	});
});

it.each([
	["created", "created"],
	["nobody", undefined],
])("范围 %s 读成 %s：不合法时使用默认范围", (runScope, expected) => {
	expect(testRunsSearchSchema.parse({ runScope })).toEqual({
		runScope: expected,
	});
});

it.each([
	[undefined, "related"],
	["assigned", "assigned"],
	["created", "created"],
	["all", undefined],
] as const)("地址中的范围 %s：列表接口的 scope 是 %s", (runScope, scope) => {
	expect(testRunListInput("p1", { runScope }).scope).toBe(scope);
});

it("testRunListInput 把页码、关键词和状态传给列表接口", () => {
	expect(
		testRunListInput("p1", {
			runKeyword: "回归",
			runPage: 2,
			runPageSize: 50,
			runStatus: "ready",
		})
	).toEqual({
		keyword: "回归",
		page: 2,
		pageSize: 50,
		projectId: "p1",
		scope: "related",
		status: "ready",
	});
});

it("分页不算筛选条件", () => {
	expect(isFilteredRunSearch({ runPage: 2 })).toBe(false);
});
