import type { TestCase } from "@automationstack/db/schema/test-cases";
import { useEffect, useRef } from "react";

/**
 * 用例载入后进入一次编辑状态。用于打开时直接编辑的抽屉。
 * 之后保存或取消编辑，以及用例重新载入，都不再自动进入编辑状态。
 */
export function useStartEditingOnLoad(
	enabled: boolean,
	testCase: TestCase | undefined,
	startEditing: () => void
): void {
	const started = useRef(false);
	useEffect(() => {
		if (!enabled || started.current || testCase === undefined) {
			return;
		}
		started.current = true;
		startEditing();
	}, [enabled, startEditing, testCase]);
}
