import { describe, expect, it } from "vitest";

import {
	isFilteredReportSearch,
	reportListInput,
	reportsSearchSchema,
	withReportPerson,
} from "@/components/reports/reports-search";

const USER_ID = "00000000-0000-4000-8000-000000000001";

describe("reportListInput", () => {
	it.each([
		["from 是当天本地 0 点，to 是下一天本地 0 点", "2026-03-01", "2026-03-31"],
		["from 在 to 之后：两个日期交换", "2026-03-31", "2026-03-01"],
	])("%s", (_name, from, to) => {
		const input = reportListInput("p1", { from, to });
		expect(input.submittedFrom).toEqual(new Date(2026, 2, 1));
		expect(input.submittedBefore).toEqual(new Date(2026, 3, 1));
	});

	it("没有 from 和 to 时保持 undefined，其他条件原样传入", () => {
		expect(
			reportListInput("p1", { kw: "冒烟", page: 2, submitter: "system" })
		).toEqual({
			keyword: "冒烟",
			page: 2,
			projectId: "p1",
			scope: "related",
			submittedBefore: undefined,
			submittedFrom: undefined,
			submitter: "system",
		});
	});
});

describe("范围和按人筛选", () => {
	it.each([
		["默认是与我相关", {}, "related"],
		["选择的范围", { scope: "executed" }, "executed"],
		["全部：不传范围", { scope: "all" }, undefined],
	] as const)("%s", (_name, search, scope) => {
		expect(reportListInput("p1", search).scope).toBe(scope);
	});

	it("选了一个人：范围改为全部，回到第 1 页；取消时范围不变", () => {
		const picked = withReportPerson({ kw: "a", page: 3 }, "creator", USER_ID);
		expect(picked).toEqual({ creator: USER_ID, kw: "a", scope: "all" });
		expect(reportListInput("p1", picked).creator).toBe(USER_ID);
		expect(
			withReportPerson(
				{ executor: USER_ID, scope: "created" },
				"executor",
				undefined
			)
		).toEqual({ scope: "created" });
	});
});

describe("reportsSearchSchema", () => {
	it.each([
		["日期格式不对", { from: "2026/03/01", to: "昨天" }],
		["页码不是正整数", { page: 0 }],
		["页码不是整数", { page: 1.5 }],
		["提交人既不是 uuid 也不是 system", { submitter: "alice" }],
		["创建人和执行人不是 uuid", { creator: "system", executor: "bob" }],
		["范围不存在", { scope: "mine" }],
	])("%s：忽略这个条件，不报错", (_name, raw) => {
		expect(reportsSearchSchema.parse(raw)).toEqual({});
	});

	it("合法的值保留", () => {
		const raw = {
			from: "2026-03-01",
			kw: "a",
			page: 3,
			submitter: USER_ID,
			to: "2026-03-02",
		};
		expect(reportsSearchSchema.parse(raw)).toEqual(raw);
	});
});

describe("isFilteredReportSearch", () => {
	it.each([
		[{}, false],
		[{ page: 3, scope: "created" }, false],
		[{ creator: USER_ID }, true],
		[{ executor: USER_ID }, true],
		[{ kw: "a" }, true],
		[{ submitter: "system" }, true],
		[{ from: "2026-03-01" }, true],
		[{ to: "2026-03-01" }, true],
	] as const)("%j → %s", (search, filtered) => {
		expect(isFilteredReportSearch(search)).toBe(filtered);
	});
});
