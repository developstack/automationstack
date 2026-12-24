import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ReportListEmpty } from "@/components/reports/report-list-empty";
import { ReportListToolbar } from "@/components/reports/report-list-toolbar";
import type { ReportsSearch } from "@/components/reports/reports-search";
import { pickOption } from "@/test-dom-fixtures";

const ALICE = "00000000-0000-4000-8000-000000000001";
const PEOPLE = {
	creators: [{ id: ALICE, name: "alice" }],
	executors: [{ id: ALICE, name: "alice" }],
	submitters: [{ id: null, name: null }],
};

async function pick(filterName: string, option: string) {
	fireEvent.click(screen.getByRole("combobox", { name: filterName }));
	await pickOption(option);
}

function renderToolbar(search: ReportsSearch = {}) {
	const filters = {
		setCreator: vi.fn(),
		setExecutor: vi.fn(),
		setFrom: vi.fn(),
		setKeyword: vi.fn(),
		setPage: vi.fn(),
		setScope: vi.fn(),
		setSubmitter: vi.fn(),
		setTo: vi.fn(),
	};
	render(
		<ReportListToolbar filters={filters} people={PEOPLE} search={search} />
	);
	return filters;
}

describe("ReportListToolbar", () => {
	it("默认范围是「与我相关」，可以改为全部", async () => {
		const filters = renderToolbar();
		const scope = screen.getByRole("combobox", {
			name: "按范围筛选测试报告",
		});
		expect(scope.textContent).toContain("与我相关");
		await pick("按范围筛选测试报告", "全部测试报告");
		expect(filters.setScope).toHaveBeenCalledWith("all");
	});

	it.each([
		["创建人", "alice", "setCreator", ALICE],
		["执行人", "alice", "setExecutor", ALICE],
		["提交人", "系统自动提交", "setSubmitter", "system"],
	] as const)("按%s筛选", async (role, option, setter, value) => {
		const filters = renderToolbar();
		await pick(`按${role}筛选测试报告`, option);
		expect(filters[setter]).toHaveBeenCalledWith(value);
	});
});

describe("ReportListEmpty", () => {
	it.each<[ReportsSearch, string]>([
		[{}, "没有与你相关的测试报告"],
		[{ scope: "executed" }, "没有你执行的测试报告"],
		[{ scope: "created" }, "没有你创建的测试报告"],
		[{ scope: "all" }, "还没有提交的测试报告"],
		[{ kw: "a" }, "没有符合条件的测试报告"],
	])("%j：%s", (search, title) => {
		render(<ReportListEmpty search={search} />);
		expect(screen.getByText(title)).toBeTruthy();
	});
});
