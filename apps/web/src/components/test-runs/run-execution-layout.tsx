import { cn } from "@automationstack/ui/lib/utils";

import { AddRunCasesSheet } from "@/components/test-runs/add-run-cases-sheet";
import { RunEvents } from "@/components/test-runs/run-events";
import { RunExecutionBody } from "@/components/test-runs/run-execution-body";
import { RunExecutionHeader } from "@/components/test-runs/run-execution-header";
import type { RunExecutionState } from "@/components/test-runs/run-execution-state";
import { RunLockedBanner } from "@/components/test-runs/run-locked-banner";
import { RunMindmapView } from "@/components/test-runs/run-mindmap-view";
import type { RunView } from "@/components/test-runs/run-view-switch";
import { RunVoidedBanner } from "@/components/test-runs/run-voided-banner";

export interface RunExecutionLayoutProps extends RunExecutionState {
	onOpenInList: (runCaseId: string) => void;
	onViewChange: (view: RunView) => void;
	projectId: string;
	view: RunView;
}

function RunExecutionBanner({ data }: Pick<RunExecutionLayoutProps, "data">) {
	const { run } = data;
	if (run.voidedAt !== null) {
		return (
			<RunVoidedBanner
				voidedAt={run.voidedAt}
				voidedByName={data.voidedByName}
				voidReason={run.voidReason}
			/>
		);
	}
	if (run.submittedAt !== null) {
		return (
			<RunLockedBanner
				submittedAt={run.submittedAt}
				submittedBy={run.submittedBy}
				submittedByName={data.submittedByName}
			/>
		);
	}
	return null;
}

export function RunExecutionLayout(props: RunExecutionLayoutProps) {
	const { data } = props;
	// 已提交或已作废的测试任务在顶栏下显示只读说明。
	const showBanner = data.permissions.locked;
	return (
		<div
			className={cn(
				"flex min-h-0 flex-col lg:grid lg:flex-1",
				showBanner
					? "lg:grid-rows-run-execution-banner"
					: "lg:grid-rows-run-execution"
			)}
		>
			<RunExecutionHeader
				counts={{ ...props.selection.counts, total: data.cases.length }}
				mine={data.mine}
				onViewChange={props.onViewChange}
				projectId={props.projectId}
				run={data.run}
				view={props.view}
			/>
			{showBanner ? <RunExecutionBanner data={data} /> : null}
			{props.view === "mindmap" ? (
				<div className="h-dvh min-h-0 lg:h-auto">
					<RunMindmapView
						canEditCases={data.permissions.canEditCases}
						cases={data.cases}
						onAddCases={props.onOpenAdd}
						onOpenInList={props.onOpenInList}
						projectId={props.projectId}
						run={data.run}
					/>
				</div>
			) : (
				<RunExecutionBody {...props} />
			)}
			<RunEvents runId={data.run.id} />
			<AddRunCasesSheet
				onClose={props.onCloseAdd}
				open={props.addOpen}
				projectId={props.projectId}
				runId={data.run.id}
			/>
		</div>
	);
}
