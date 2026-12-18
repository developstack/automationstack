import { canUnlockTestRun } from "@automationstack/api/lib/test-run-access";
import { Button } from "@automationstack/ui/components/button";
import { useCallback, useState } from "react";

import { UnlockRunDialog } from "@/components/test-runs/unlock-run-dialog";
import { useRunViewer } from "@/components/test-runs/use-run-viewer";

interface ReportUnlockButtonProps {
	runId: string;
	runName: string;
}

/** 已提交报告的「解锁」按钮：只有管理员看到。服务端用同一条规则检查。 */
export function ReportUnlockButton({
	runId,
	runName,
}: ReportUnlockButtonProps) {
	const [open, setOpen] = useState(false);
	const close = useCallback(() => setOpen(false), []);
	const show = useCallback(() => setOpen(true), []);
	const viewer = useRunViewer();
	if (viewer === null || !canUnlockTestRun(viewer)) {
		return null;
	}
	return (
		<>
			<Button className="ml-auto" onClick={show} size="sm" variant="outline">
				解锁
			</Button>
			<UnlockRunDialog
				onClose={close}
				open={open}
				runId={runId}
				runName={runName}
			/>
		</>
	);
}
