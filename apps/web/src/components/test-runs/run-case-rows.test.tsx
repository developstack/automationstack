import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { RunCaseRows } from "@/components/test-runs/run-case-rows";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";

const cases = ["甲", "乙", "丙"].map(
	(name) =>
		({
			assignee: name === "甲" ? { avatarId: null, username: "alice" } : null,
			runCase: {
				assigneeId: name === "甲" ? "u-alice" : null,
				id: name,
				result: "untested",
			},
			testCase: { id: `case-${name}`, name, priority: "P2" },
		}) as unknown as RunCaseDetail
);

function renderRows(movable: boolean, highlightUserId: string | null = null) {
	const onMoveCase = vi.fn();
	const onSelect = vi.fn();
	render(
		<RunCaseRows
			cases={cases}
			checkedIds={new Set()}
			highlightUserId={highlightUserId}
			onMoveCase={movable ? onMoveCase : null}
			onSelect={onSelect}
			onToggleChecked={vi.fn()}
			selectable={false}
			selectedRunCaseId={null}
		/>
	);
	return { onMoveCase, onSelect };
}

const row = (name: string) =>
	screen.getByText(name).closest("button") as HTMLElement;

describe("RunCaseRows：调整用例顺序", () => {
	it.each([
		["ArrowUp", "乙", "甲"],
		["ArrowDown", "乙", "丙"],
	])("moves a case with Alt+%s", (key, active, over) => {
		const { onMoveCase } = renderRows(true);
		fireEvent.keyDown(row(active), { altKey: true, key });
		expect(onMoveCase).toHaveBeenCalledWith(active, over);
	});

	it.each([
		["the first case up", true, "甲", { altKey: true, key: "ArrowUp" }],
		["a case without Alt", true, "乙", { key: "ArrowUp" }],
		["a case of a locked run", false, "乙", { altKey: true, key: "ArrowUp" }],
	])("does not move %s", (_name, movable, name, event) => {
		const { onMoveCase } = renderRows(movable);
		fireEvent.keyDown(row(name), event);
		expect(onMoveCase).not.toHaveBeenCalled();
	});

	it("names the assignee for screen readers only, without an avatar", () => {
		renderRows(true);
		expect(screen.getByText("指派给 alice").className).toBe("sr-only");
		expect(row("甲").querySelector(".rounded-full")).toBeNull();
		expect(row("乙").textContent).not.toContain("指派给");
	});

	it.each([
		["u-alice", ["乙", "丙"]],
		[null, []],
	])("dims the cases that are not assigned to %s", (userId, dimmed) => {
		renderRows(true, userId);
		expect(
			["甲", "乙", "丙"].filter((name) =>
				screen.getByText(name).classList.contains("text-muted-foreground")
			)
		).toEqual(dimmed);
	});

	it("still selects a case with a click", () => {
		const { onSelect } = renderRows(true);
		fireEvent.click(row("乙"));
		expect(onSelect).toHaveBeenCalledWith("乙");
	});
});
