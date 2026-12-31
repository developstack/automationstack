import { Button } from "@automationstack/ui/components/button";
import { ChevronDownIcon } from "lucide-react";

import {
	type AssignHandler,
	AssignMenu,
} from "@/components/test-runs/assign-menu";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import { RUN_SECTION_TEXT } from "@/components/test-runs/run-panel-typography";

export interface RunCaseAssigneeProps {
	item: RunCaseDetail;
	/** 为 null 时只显示指派人（已提交或已作废的测试任务）。 */
	onAssign: AssignHandler | null;
	projectId: string;
}

/** 一条用例的指派人，点击后可以指派给其他人。 */
export function RunCaseAssignee({
	item,
	onAssign,
	projectId,
}: RunCaseAssigneeProps) {
	const text = `指派给：${item.assignee?.username ?? "未指派"}`;
	if (onAssign === null) {
		return <span className={RUN_SECTION_TEXT}>{text}</span>;
	}
	const { assigneeId } = item.runCase;
	return (
		<AssignMenu
			canUnassign={assigneeId !== null}
			currentId={assigneeId}
			onAssign={onAssign}
			projectId={projectId}
			trigger={
				<Button size="sm" type="button" variant="outline">
					{text}
					<ChevronDownIcon aria-hidden="true" data-icon="inline-end" />
				</Button>
			}
		/>
	);
}
