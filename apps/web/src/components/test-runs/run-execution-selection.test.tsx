import type { TestRunCaseResult } from "@automationstack/db/schema/test-runs";
import type { PublicUser } from "@automationstack/db/schema/users";
import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";

import {
	DEFAULT_RUN_CASE_FILTER,
	type RunCaseDetail,
} from "@/components/test-runs/run-execution-meta";
import { useRunCaseSelection } from "@/components/test-runs/run-execution-selection";

const ME = { id: "me" } as PublicUser;

function row(
	id: string,
	assigneeId: string,
	result: TestRunCaseResult = "untested"
): RunCaseDetail {
	return {
		runCase: { assigneeId, id, result },
		testCase: { id: `case-${id}`, moduleId: "m", moduleName: "登录" },
	} as unknown as RunCaseDetail;
}

const CASES = [row("a", "other"), row("b", "me", "passed"), row("c", "me")];

function renderSelection(
	cases: readonly RunCaseDetail[],
	selectedRunCaseId?: string
) {
	return renderHook(
		(current: readonly RunCaseDetail[]) =>
			useRunCaseSelection({
				cases: current,
				filter: DEFAULT_RUN_CASE_FILTER,
				selectedRunCaseId,
				user: ME,
			}).selected?.runCase.id,
		{ initialProps: cases }
	);
}

it.each([
	["地址中没有用例：第一条指派给自己的未测用例", CASES, undefined, "c"],
	["地址中有用例：使用地址中的用例", CASES, "a", "a"],
	["没有指派给自己的用例：第一条用例", [row("a", "other")], undefined, "a"],
])("%s", (_name, cases, selectedId, expected) => {
	expect(renderSelection(cases, selectedId).result.current).toBe(expected);
});

it("写入结论后仍然显示同一条用例", () => {
	const { rerender, result } = renderSelection([...CASES, row("d", "me")]);
	rerender([...CASES.slice(0, 2), row("c", "me", "failed"), row("d", "me")]);
	expect(result.current).toBe("c");
});
