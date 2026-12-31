import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { RunCaseHeading } from "@/components/test-runs/run-case-heading";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";

// 抽屉的内容需要服务端数据。这里只检查「编辑」按钮是否显示。
vi.mock("@/components/cases/case-detail-sheet", () => ({
	CaseDetailSheet: () => null,
}));

vi.mock("@/components/test-runs/run-case-header-actions", () => ({
	RunCaseHeaderActions: () => null,
}));

const item = {
	runCase: { id: "r1", result: "untested" },
	testCase: {
		id: "c1",
		maintainer: null,
		moduleName: "支付",
		name: "下单支付",
	},
} as unknown as RunCaseDetail;

describe("RunCaseHeading", () => {
	it.each([
		["shows", false, 1],
		["does not show", true, 0],
	])("%s the edit button when locked is %s", (_label, locked, count) => {
		render(
			<RunCaseHeading
				assignee={null}
				canConclude
				editing={false}
				locked={locked}
				onEdit={null}
				onReset={vi.fn()}
				runCase={item.runCase}
				testCase={item.testCase}
			/>
		);
		expect(screen.queryAllByRole("button", { name: "编辑" })).toHaveLength(
			count
		);
	});
});
