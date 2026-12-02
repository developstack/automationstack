import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { RunCaseEditButton } from "@/components/test-runs/run-case-edit-button";

const CASE_ID = "00000000-0000-4000-8000-000000000001";

// 抽屉的内容需要服务端数据。这里只检查按钮把哪条用例交给抽屉，以及关闭后抽屉消失。
vi.mock("@/components/cases/case-detail-sheet", () => ({
	CaseDetailSheet: ({
		caseId,
		editOnOpen,
		onClose,
	}: {
		caseId: string | undefined;
		editOnOpen?: boolean;
		onClose: () => void;
	}) =>
		caseId === undefined ? null : (
			<div role="dialog">
				{caseId}
				{editOnOpen === true ? "（编辑状态）" : null}
				<button onClick={onClose} type="button">
					关闭
				</button>
			</div>
		),
}));

describe("RunCaseEditButton", () => {
	it("点击「编辑」在抽屉中打开这条用例并直接编辑，关闭后抽屉消失", () => {
		render(<RunCaseEditButton caseId={CASE_ID} />);
		expect(screen.queryByRole("dialog")).toBeNull();

		fireEvent.click(screen.getByRole("button", { name: "编辑" }));
		const dialog = screen.getByRole("dialog").textContent;
		expect(dialog).toContain(CASE_ID);
		expect(dialog).toContain("（编辑状态）");

		fireEvent.click(screen.getByRole("button", { name: "关闭" }));
		expect(screen.queryByRole("dialog")).toBeNull();
	});
});
