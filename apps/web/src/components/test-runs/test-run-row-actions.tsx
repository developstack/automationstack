import {
	canUnlockTestRun,
	canVoidTestRun,
} from "@automationstack/api/lib/test-run-access";
import { isTestRunVoidable } from "@automationstack/db/repositories/test-run-status-core";
import type { TestRunListItem } from "@automationstack/db/repositories/test-runs-repository";
import { useCallback, useState } from "react";

import { AssignRunDialog } from "@/components/test-runs/assign-run-dialog";
import { CreateFromFailedDialog } from "@/components/test-runs/create-from-failed-dialog";
import { isTestRunLocked } from "@/components/test-runs/test-run-rates";
import { TestRunRowActionsMenu } from "@/components/test-runs/test-run-row-actions-menu";
import { UnlockRunDialog } from "@/components/test-runs/unlock-run-dialog";
import { useRunViewer } from "@/components/test-runs/use-run-viewer";
import { VoidRunDialog } from "@/components/test-runs/void-run-dialog";

function useDialogToggle(): [boolean, () => void, () => void] {
	const [open, setOpen] = useState(false);
	const show = useCallback(() => setOpen(true), []);
	const hide = useCallback(() => setOpen(false), []);
	return [open, show, hide];
}

interface TestRunRowActionsProps {
	item: TestRunListItem;
	onEdit: (runId: string) => void;
}

interface RowActionAbilities {
	canAssign: boolean;
	canEdit: boolean;
	canRetest: boolean;
	canUnlock: boolean;
	canVoid: boolean;
}

/** 不能用的操作不放进菜单。每一项与服务端用同一条规则。 */
function useRowActionAbilities({
	counts,
	run,
}: TestRunListItem): RowActionAbilities {
	const viewer = useRunViewer();
	return {
		canAssign: !isTestRunLocked(run.status) && counts.total > 0,
		// 已提交和已作废的测试任务不能编辑。
		canEdit: !isTestRunLocked(run.status),
		canRetest: counts.failed > 0,
		// 已提交，并且是管理员。
		canUnlock:
			viewer !== null && run.status === "submitted" && canUnlockTestRun(viewer),
		// 状态允许，并且是创建者或管理员。
		canVoid:
			viewer !== null &&
			isTestRunVoidable(run.status) &&
			canVoidTestRun(viewer, run.createdBy),
	};
}

export function TestRunRowActions({ item, onEdit }: TestRunRowActionsProps) {
	const { counts, run } = item;
	const [assigning, openAssign, closeAssign] = useDialogToggle();
	const [retesting, openRetest, closeRetest] = useDialogToggle();
	const [voiding, openVoid, closeVoid] = useDialogToggle();
	const [unlocking, openUnlock, closeUnlock] = useDialogToggle();
	const target = { runId: run.id, runName: run.name };
	const abilities = useRowActionAbilities(item);
	const handleEdit = useCallback(() => onEdit(run.id), [onEdit, run.id]);

	// 一项都不能用时，不显示「更多操作」按钮。
	if (!Object.values(abilities).some(Boolean)) {
		return null;
	}

	return (
		<>
			<TestRunRowActionsMenu
				{...abilities}
				onAssign={openAssign}
				onEdit={handleEdit}
				onRetest={openRetest}
				onUnlock={openUnlock}
				onVoid={openVoid}
				runName={run.name}
			/>
			<AssignRunDialog
				onClose={closeAssign}
				open={assigning}
				projectId={run.projectId}
				{...target}
			/>
			<VoidRunDialog onClose={closeVoid} open={voiding} {...target} />
			<UnlockRunDialog onClose={closeUnlock} open={unlocking} {...target} />
			<CreateFromFailedDialog
				failedCount={counts.failed}
				onClose={closeRetest}
				open={retesting}
				projectId={run.projectId}
				sourceName={run.name}
				sourceRunId={run.id}
			/>
		</>
	);
}
