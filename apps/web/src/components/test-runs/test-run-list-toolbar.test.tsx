import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { TestRunListToolbar } from "@/components/test-runs/test-run-list-toolbar";
import { pickOption } from "@/test-dom-fixtures";

const STATUS_FILTER = "按状态筛选测试任务";
const SCOPE_FILTER = "按范围筛选测试任务";

function renderToolbar(filterName: string) {
	const handlers = { onScopeChange: vi.fn(), onStatusChange: vi.fn() };
	render(
		<TestRunListToolbar
			count={0}
			loaded
			onKeywordChange={vi.fn()}
			search={{}}
			{...handlers}
		/>
	);
	return {
		...handlers,
		trigger: screen.getByRole("combobox", { name: filterName }),
	};
}

it.each([
	["状态写明不含已作废的测试任务", STATUS_FILTER, "全部（不含已作废）"],
	["范围是与我相关", SCOPE_FILTER, "与我相关"],
])("默认的筛选：%s", (_name, filterName, label) => {
	expect(renderToolbar(filterName).trigger.textContent).toContain(label);
});

it("状态筛选有「已作废」，选中后只按已作废筛选", async () => {
	const { onStatusChange, trigger } = renderToolbar(STATUS_FILTER);
	fireEvent.click(trigger);
	await pickOption("已作废");
	expect(onStatusChange).toHaveBeenCalledWith("voided");
});

it.each([
	["指派给我的", "assigned"],
	["我创建的", "created"],
	["全部测试任务", "all"],
])("范围筛选选「%s」", async (label, scope) => {
	const { onScopeChange, trigger } = renderToolbar(SCOPE_FILTER);
	fireEvent.click(trigger);
	await pickOption(label);
	expect(onScopeChange).toHaveBeenCalledWith(scope);
});
