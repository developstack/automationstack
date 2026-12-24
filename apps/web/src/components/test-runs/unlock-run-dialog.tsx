import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@automationstack/ui/components/alert-dialog";
import { useCallback } from "react";

import { useUnlockTestRun } from "@/components/test-runs/use-test-run-list-mutations";
import { useCloseOnDismiss } from "@/components/use-close-on-dismiss";

export interface UnlockRunDialogProps {
	onClose: () => void;
	open: boolean;
	runId: string;
	runName: string;
}

export function UnlockRunDialog({
	onClose,
	open,
	runId,
	runName,
}: UnlockRunDialogProps) {
	const unlockRun = useUnlockTestRun(onClose);
	const handleOpenChange = useCloseOnDismiss(onClose);
	const handleConfirm = useCallback(() => {
		unlockRun.mutate({ runId });
	}, [runId, unlockRun]);

	return (
		<AlertDialog onOpenChange={handleOpenChange} open={open}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>解锁测试任务「{runName}」？</AlertDialogTitle>
					<AlertDialogDescription>
						解锁后，测试任务回到「已完成」，结论、说明和附件可以再修改，报告要重新提交。
						自动提交从现在重新计时。
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>返回</AlertDialogCancel>
					<AlertDialogAction
						disabled={unlockRun.isPending}
						onClick={handleConfirm}
					>
						解锁测试任务
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
