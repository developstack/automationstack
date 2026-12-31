import type { TestRunCaseResult } from "@automationstack/db/schema/test-runs";
import { cn } from "@automationstack/ui/lib/utils";
import type { CSSProperties, ReactNode } from "react";

import { RunCaseAssignee } from "@/components/test-runs/run-case-assignee";
import { RunCaseList } from "@/components/test-runs/run-case-list";
import { RunCasePanel } from "@/components/test-runs/run-case-panel";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import type { RunExecutionState } from "@/components/test-runs/run-execution-state";
import { useRunListPane } from "@/components/test-runs/run-list-pane";
import { RunListRail } from "@/components/test-runs/run-list-rail";
import { RunListSplitter } from "@/components/test-runs/run-list-splitter";

export interface RunExecutionBodyProps extends RunExecutionState {
	projectId: string;
}

function ExecutionCaseList({
	onCollapse,
	...props
}: RunExecutionBodyProps & { onCollapse: () => void }) {
	const { bulk, checked, data, selection, verdict } = props;
	return (
		<RunCaseList
			canConclude={data.permissions.canConclude}
			canEditCases={data.permissions.canEditCases}
			cases={selection.visibleCases}
			checkedIds={checked.checkedIds}
			filter={data.filter}
			highlightUserId={data.mine.total > 0 ? (data.user?.id ?? null) : null}
			moduleOptions={selection.moduleOptions}
			onAddCases={props.onOpenAdd}
			onAssign={props.assign.assignChecked}
			onBulkPass={bulk.handleBulkPass}
			onCollapse={onCollapse}
			onFilterChange={data.setFilter}
			onMoveCase={data.permissions.canEditCases ? data.moveCase : null}
			onRemoveCases={bulk.handleRemoveCases}
			onSelect={verdict.handleSelect}
			onToggleAll={bulk.handleToggleAll}
			onToggleChecked={checked.toggle}
			projectId={props.projectId}
			runId={data.run.id}
			selectedModuleId={selection.selected?.testCase.moduleId ?? null}
			selectedRunCaseId={selection.selected?.runCase.id ?? null}
		/>
	);
}

function SelectedCaseAssignee({
	assign,
	data,
	projectId,
	selection,
}: RunExecutionBodyProps) {
	return selection.selected === null ? null : (
		<RunCaseAssignee
			item={selection.selected}
			onAssign={data.permissions.locked ? null : assign.assignSelected}
			projectId={projectId}
		/>
	);
}

/** 左边是用例列表，右边是选中的用例。列表可以拖动宽度，也可以收起；窗口较窄时上下排列。 */
export function RunExecutionBody(props: RunExecutionBodyProps) {
	const { data, selection, verdict } = props;
	const pane = useRunListPane();
	return (
		<div
			className={cn(
				"grid min-h-0 grid-cols-1",
				pane.open
					? "lg:grid-cols-run-execution"
					: "lg:grid-cols-run-execution-collapsed"
			)}
			style={{ "--run-list-width": `${pane.width}px` } as CSSProperties}
		>
			<div
				className={cn(
					"flex min-h-0 min-w-0 *:flex-1",
					pane.open || "lg:hidden"
				)}
			>
				<ExecutionCaseList {...props} onCollapse={pane.close} />
			</div>
			{pane.open ? (
				<RunListSplitter pane={pane} />
			) : (
				<RunListRail
					cases={selection.visibleCases}
					onExpand={pane.expand}
					onSelect={verdict.handleSelect}
					selectedRunCaseId={selection.selected?.runCase.id ?? null}
				/>
			)}
			<RunExecutionCasePane
				assignee={<SelectedCaseAssignee {...props} />}
				canConclude={data.permissions.canConclude}
				locked={data.permissions.locked}
				onCommentSave={verdict.handleCommentSave}
				onPick={verdict.handleVerdict}
				onReset={verdict.handleReset}
				onStorageUnavailable={props.storage.markUnavailable}
				selected={selection.selected}
				storageUnavailable={props.storage.unavailable}
			/>
		</div>
	);
}

interface RunExecutionCasePaneProps {
	assignee: ReactNode;
	canConclude: boolean;
	locked: boolean;
	onCommentSave: (comment: string | null) => void;
	onPick: (result: TestRunCaseResult) => void;
	onReset: () => void;
	onStorageUnavailable: () => void;
	selected: RunCaseDetail | null;
	storageUnavailable: boolean;
}

function RunExecutionCasePane({
	assignee,
	canConclude,
	locked,
	onCommentSave,
	onPick,
	onReset,
	onStorageUnavailable,
	selected,
	storageUnavailable,
}: RunExecutionCasePaneProps) {
	return (
		<div className="relative min-h-0 overflow-y-auto bg-muted/40">
			{selected === null ? (
				<p className="p-8 text-center text-muted-foreground text-sm">
					这个测试任务里还没有用例，先追加几条再开始测。
				</p>
			) : (
				<RunCasePanel
					assignee={assignee}
					canConclude={canConclude}
					item={selected}
					key={selected.runCase.id}
					locked={locked}
					onCommentSave={onCommentSave}
					onPick={onPick}
					onReset={onReset}
					onStorageUnavailable={onStorageUnavailable}
					storageUnavailable={storageUnavailable}
				/>
			)}
		</div>
	);
}
