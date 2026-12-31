import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { RunCaseAssignee } from "@/components/test-runs/run-case-assignee";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import { openMenuItems, renderWithQuery } from "@/test-dom-fixtures";

vi.mock("@/components/auth/use-session", () => ({
	useSession: () => ({ user: { id: "u-alice", username: "alice" } }),
}));
vi.mock("@/utils/orpc", () => ({
	orpc: {
		projectMembers: {
			list: { queryOptions: () => ({ queryKey: ["members"] }) },
		},
	},
}));

const MEMBERS = [
	{ disabledAt: null, userId: "u-alice", username: "alice" },
	{ disabledAt: null, userId: "u-bob", username: "bob" },
	{ disabledAt: new Date(), userId: "u-carol", username: "carol" },
];

function renderAssignee(assignee: "bob" | null, locked = false) {
	const onAssign = vi.fn();
	const item = {
		assignee: assignee === null ? null : { avatarId: null, username: assignee },
		runCase: { assigneeId: assignee === null ? null : `u-${assignee}` },
	} as unknown as RunCaseDetail;
	renderWithQuery(
		<RunCaseAssignee
			item={item}
			onAssign={locked ? null : onAssign}
			projectId="p1"
		/>,
		[["members"], MEMBERS]
	);
	return onAssign;
}

describe("RunCaseAssignee：把用例指派给项目成员", () => {
	it.each([
		["没有指派人：不显示「取消指派」", null, "未指派", ["alice（我）", "bob"]],
		["有指派人：不列出这个人", "bob", "bob", ["alice（我）", "取消指派"]],
	] as const)("%s", async (_name, assignee, shown, items) => {
		renderAssignee(assignee);
		expect(await openMenuItems(`指派给：${shown}`)).toEqual(items);
	});

	it.each([
		[null, "bob", "u-bob"],
		["bob", "取消指派", null],
	] as const)("指派人是 %s 时选择「%s」", async (assignee, name, expected) => {
		const onAssign = renderAssignee(assignee);
		await openMenuItems(`指派给：${assignee ?? "未指派"}`);
		fireEvent.click(screen.getByRole("menuitem", { name }));
		expect(onAssign).toHaveBeenCalledWith(expected);
	});

	it("已锁定的测试任务只显示指派人", () => {
		renderAssignee("bob", true);
		expect(screen.getByText("指派给：bob")).toBeTruthy();
		expect(screen.queryByRole("button")).toBeNull();
	});
});
