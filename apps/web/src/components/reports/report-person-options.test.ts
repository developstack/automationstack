import { describe, expect, it } from "vitest";

import {
	peopleOptions,
	personFilterOptions,
	submitterOptions,
} from "@/components/reports/report-person-options";

const ALICE = "00000000-0000-4000-8000-000000000001";
const STRANGER = "00000000-0000-4000-8000-000000000009";

const SUBMITTERS = submitterOptions([
	{ id: ALICE, name: "alice" },
	{ id: null, name: null },
]);

const BASE_OPTIONS = [
	{ label: "全部提交人", value: "all" },
	{ label: "alice", value: ALICE },
	{ label: "系统自动提交", value: "system" },
];

describe("personFilterOptions", () => {
	it.each([
		["没有选择提交人", undefined],
		["选择的提交人在列表中", ALICE],
		["选择系统自动提交", "system"],
	])("%s：只有全部和列表中的提交人", (_name, selected) => {
		expect(personFilterOptions("提交人", SUBMITTERS, selected)).toEqual(
			BASE_OPTIONS
		);
	});

	it("选择的人不在列表中：最后增加「未知」", () => {
		const people = peopleOptions([{ id: ALICE, name: "alice" }]);
		expect(personFilterOptions("执行人", people, STRANGER)).toEqual([
			{ label: "全部执行人", value: "all" },
			{ label: "alice", value: ALICE },
			{ label: "未知执行人", value: STRANGER },
		]);
	});
});
