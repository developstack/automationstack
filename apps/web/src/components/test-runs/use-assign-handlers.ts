import { useCallback } from "react";

import type { AssignHandler } from "@/components/test-runs/assign-menu";
import type { RunCaseMutations } from "@/components/test-runs/run-execution-handlers";
import type {
	CheckedIds,
	RunCaseSelection,
} from "@/components/test-runs/run-execution-selection";

export interface RunAssignHandlers {
	/** 指派勾选的用例。 */
	assignChecked: AssignHandler;
	/** 指派右侧正在显示的用例。 */
	assignSelected: AssignHandler;
}

export function useAssignHandlers({
	checked,
	mutations,
	runId,
	selection,
}: {
	checked: CheckedIds;
	mutations: RunCaseMutations;
	runId: string;
	selection: RunCaseSelection;
}): RunAssignHandlers {
	const { mutate } = mutations.assign;
	const { checkedIds, clear } = checked;
	const selectedId = selection.selected?.runCase.id;
	const assignChecked = useCallback<AssignHandler>(
		(assigneeId) =>
			mutate(
				{ assigneeId, runCaseIds: [...checkedIds], runId },
				{ onSuccess: clear }
			),
		[checkedIds, clear, mutate, runId]
	);
	const assignSelected = useCallback<AssignHandler>(
		(assigneeId) => {
			if (selectedId !== undefined) {
				mutate({ assigneeId, runCaseIds: [selectedId], runId });
			}
		},
		[mutate, runId, selectedId]
	);
	return { assignChecked, assignSelected };
}
