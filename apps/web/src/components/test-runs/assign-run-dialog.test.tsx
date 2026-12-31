import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	AssignRunDialog,
	overwriteSummary,
} from "@/components/test-runs/assign-run-dialog";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import { pickOption, renderWithQuery } from "@/test-dom-fixtures";

const mutate = vi.hoisted(() => vi.fn());

vi.mock("@/components/test-runs/use-test-run-list-mutations", () => ({
	useAssignWholeRun: () => ({ isPending: false, mutate }),
}));
vi.mock("@/components/test-runs/use-assignee-options", () => ({
	useAssigneeOptions: () => ({
		options: [
			{ label: "alice（我）", value: "u-alice" },
			{ label: "bob", value: "u-bob" },
		],
		selfId: "u-alice",
	}),
}));
vi.mock("@/utils/orpc", () => ({
	orpc: {
		testRuns: { get: { queryOptions: () => ({ queryKey: ["run"] }) } },
	},
}));

const CASES = ["alice", "bob", null].map(
	(name) =>
		({
			assignee: name === null ? null : { avatarId: null, username: name },
			runCase: { assigneeId: name === null ? null : `u-${name}` },
		}) as unknown as RunCaseDetail
);

beforeEach(() => {
	mutate.mockClear();
});

describe("overwriteSummary：说明会改掉谁的用例", () => {
	const all = "全部 3 条用例都会指派给选择的人。";
	it.each([
		["还没有选择", CASES, null, all],
		[
			"有用例指派给其他人",
			CASES,
			"u-bob",
			`${all}其中 1 条现在指派给 alice，会被改掉。`,
		],
		[
			"没有用例指派给其他人",
			CASES.slice(1),
			"u-bob",
			"全部 2 条用例都会指派给选择的人。",
		],
	])("%s", (_name, cases, targetId, expected) => {
		expect(overwriteSummary(cases, targetId)).toBe(expected);
	});
});

describe("AssignRunDialog", () => {
	it("选择了人以后才能确认", async () => {
		renderWithQuery(
			<AssignRunDialog
				onClose={vi.fn()}
				open={true}
				projectId="p1"
				runId="r1"
				runName="回归"
			/>,
			[["run"], { cases: CASES }]
		);
		const confirm = screen.getByRole("button", { name: "指派全部用例" });
		fireEvent.click(confirm);
		expect(mutate).not.toHaveBeenCalled();

		fireEvent.click(screen.getByRole("combobox", { name: "指派给" }));
		await pickOption("bob");
		fireEvent.click(confirm);
		expect(mutate).toHaveBeenCalledWith({ assigneeId: "u-bob", runId: "r1" });
	});
});
