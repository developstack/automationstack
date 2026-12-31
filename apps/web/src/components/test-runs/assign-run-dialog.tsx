import { Button } from "@automationstack/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@automationstack/ui/components/dialog";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import { AssigneeSelect } from "@/components/test-runs/run-assignee-field";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import { useAssigneeOptions } from "@/components/test-runs/use-assignee-options";
import { useAssignWholeRun } from "@/components/test-runs/use-test-run-list-mutations";
import { useCloseOnDismiss } from "@/components/use-close-on-dismiss";
import { orpc } from "@/utils/orpc";

/** 说明有多少条用例已经指派给其他人，确认后会被改掉。 */
export function overwriteSummary(
	cases: readonly RunCaseDetail[],
	targetId: string | null
): string {
	const all = `全部 ${cases.length} 条用例都会指派给选择的人。`;
	const replaced = cases.filter(
		({ runCase }) =>
			runCase.assigneeId !== null && runCase.assigneeId !== targetId
	);
	if (targetId === null || replaced.length === 0) {
		return all;
	}
	const names = new Set(
		replaced.flatMap(({ assignee }) => assignee?.username ?? [])
	);
	return `${all}其中 ${replaced.length} 条现在指派给 ${[...names].join("、")}，会被改掉。`;
}

interface AssignRunFormProps {
	onClose: () => void;
	projectId: string;
	runId: string;
}

function AssignRunForm({ onClose, projectId, runId }: AssignRunFormProps) {
	const { options } = useAssigneeOptions(projectId);
	const [targetId, setTargetId] = useState<string | null>(null);
	const { data } = useQuery(
		orpc.testRuns.get.queryOptions({ input: { runId } })
	);
	const assignAll = useAssignWholeRun(onClose);
	const blocked =
		targetId === null || data === undefined || assignAll.isPending;
	const handleConfirm = useCallback(() => {
		if (!blocked) {
			assignAll.mutate({ assigneeId: targetId, runId });
		}
	}, [assignAll, blocked, runId, targetId]);
	return (
		<>
			<AssigneeSelect
				onChange={setTargetId}
				options={options}
				value={targetId}
			/>
			<p className="text-muted-foreground text-sm" role="status">
				{data === undefined
					? "正在载入用例…"
					: overwriteSummary(data.cases, targetId)}
			</p>
			<DialogFooter>
				<Button onClick={onClose} type="button" variant="outline">
					取消
				</Button>
				<Button aria-disabled={blocked} onClick={handleConfirm} type="button">
					{assignAll.isPending ? "指派中…" : "指派全部用例"}
				</Button>
			</DialogFooter>
		</>
	);
}

export interface AssignRunDialogProps extends AssignRunFormProps {
	open: boolean;
	runName: string;
}

/** 把测试任务中的全部用例指派给一个人，不受列表筛选的影响。 */
export function AssignRunDialog({
	open,
	runName,
	...form
}: AssignRunDialogProps) {
	const handleOpenChange = useCloseOnDismiss(form.onClose);
	return (
		<Dialog onOpenChange={handleOpenChange} open={open}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>指派整个测试任务</DialogTitle>
					<DialogDescription>「{runName}」</DialogDescription>
				</DialogHeader>
				{open ? <AssignRunForm {...form} /> : null}
			</DialogContent>
		</Dialog>
	);
}
