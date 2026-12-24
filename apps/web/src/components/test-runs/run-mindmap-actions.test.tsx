import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import { RunMindmapActions } from "@/components/test-runs/run-mindmap-actions";
import type { RunMindmapSelection } from "@/components/test-runs/run-mindmap-data";

const NONE: RunMindmapSelection = { kind: "none" };
const MODULE: RunMindmapSelection = {
	kind: "module",
	moduleId: "m1",
	name: "支付",
};
const CASE: RunMindmapSelection = {
	item: { testCase: { name: "退款" } } as unknown as RunCaseDetail,
	kind: "case",
};

describe("RunMindmapActions：只显示可以使用的操作", () => {
	it.each([
		["没有选中", NONE, true, true, ["从用例库添加"]],
		["模块", MODULE, true, true, ["新建用例", "从用例库添加"]],
		["已从用例库删除的模块", MODULE, true, false, ["从用例库添加"]],
		["用例", CASE, true, true, ["编辑用例", "在列表中打开"]],
		["只读，没有选中", NONE, false, true, []],
		["只读，模块", MODULE, false, true, []],
		["只读，用例", CASE, false, true, ["查看用例", "在列表中打开"]],
	])("%s", (_name, selection, canEditCases, canCreateInModule, expected) => {
		render(
			<RunMindmapActions
				canCreateInModule={canCreateInModule}
				canEditCases={canEditCases}
				onAddCases={vi.fn()}
				onCreateCase={vi.fn()}
				onOpenCase={vi.fn()}
				onOpenInList={vi.fn()}
				selection={selection}
			/>
		);
		expect(
			screen.queryAllByRole("button").map((button) => button.textContent)
		).toEqual(expected);
	});
});
