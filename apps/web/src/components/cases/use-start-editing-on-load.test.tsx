import type { TestCase } from "@automationstack/db/schema/test-cases";
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useStartEditingOnLoad } from "@/components/cases/use-start-editing-on-load";

const VERSION_1 = { currentVersion: 1, id: "case-1" } as TestCase;
const VERSION_2 = { currentVersion: 2, id: "case-1" } as TestCase;

function renderStart(enabled: boolean, testCase: TestCase | undefined) {
	const startEditing = vi.fn();
	const hook = renderHook(
		({ loaded }: { loaded: TestCase | undefined }) =>
			useStartEditingOnLoad(enabled, loaded, startEditing),
		{ initialProps: { loaded: testCase } }
	);
	return { hook, startEditing };
}

describe("useStartEditingOnLoad", () => {
	it.each([
		["打开时直接编辑，用例已载入：进入编辑", true, VERSION_1, 1],
		["打开时直接编辑，用例还没载入：等待", true, undefined, 0],
		["默认先显示详情：不进入编辑", false, VERSION_1, 0],
	])("%s", (_name, enabled, testCase, calls) => {
		const { startEditing } = renderStart(enabled, testCase);
		expect(startEditing).toHaveBeenCalledTimes(calls);
	});

	it("用例载入后进入一次编辑；保存后重新载入，不再进入", () => {
		const { hook, startEditing } = renderStart(true, undefined);
		hook.rerender({ loaded: VERSION_1 });
		hook.rerender({ loaded: VERSION_2 });
		expect(startEditing).toHaveBeenCalledOnce();
	});
});
