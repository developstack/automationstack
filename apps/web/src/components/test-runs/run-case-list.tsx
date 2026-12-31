import { Button } from "@automationstack/ui/components/button";
import { PanelLeftCloseIcon, UserPlusIcon } from "lucide-react";

import { HintTooltip } from "@/components/interaction/hint-tooltip";
import {
	type AssignHandler,
	AssignMenu,
} from "@/components/test-runs/assign-menu";
import { BulkToolbar } from "@/components/test-runs/run-case-bulk-toolbar";
import { RunCaseFilters } from "@/components/test-runs/run-case-filters";
import { RunCaseScrollArea } from "@/components/test-runs/run-case-scroll-area";
import type {
	ModuleOption,
	RunCaseDetail,
	RunCaseFilter,
} from "@/components/test-runs/run-execution-meta";
import type { MoveRunCase } from "@/components/test-runs/use-run-case-order";
import { useCollaboratorsByCaseId } from "@/realtime/use-editing";

export interface RunCaseListProps {
	canConclude: boolean;
	canEditCases: boolean;
	cases: readonly RunCaseDetail[];
	checkedIds: ReadonlySet<string>;
	filter: RunCaseFilter;
	highlightUserId: string | null;
	moduleOptions: readonly ModuleOption[];
	onAddCases: () => void;
	onAssign: AssignHandler;
	onBulkPass: () => void;
	/** 收起列表，把宽度让给右侧的用例。 */
	onCollapse: () => void;
	onFilterChange: (filter: RunCaseFilter) => void;
	onMoveCase: MoveRunCase | null;
	onRemoveCases: () => void;
	onSelect: (runCaseId: string) => void;
	onToggleAll: () => void;
	onToggleChecked: (runCaseId: string) => void;
	projectId: string;
	runId: string;
	selectedModuleId: string | null;
	selectedRunCaseId: string | null;
}

/** 指派勾选的用例。没有勾选时不显示。 */
function CheckedAssignMenu({
	cases,
	checkedIds,
	onAssign,
	projectId,
}: Pick<RunCaseListProps, "cases" | "checkedIds" | "onAssign" | "projectId">) {
	if (checkedIds.size === 0) {
		return null;
	}
	return (
		<AssignMenu
			canUnassign={cases.some(
				({ runCase }) =>
					checkedIds.has(runCase.id) && runCase.assigneeId !== null
			)}
			currentId={null}
			onAssign={onAssign}
			projectId={projectId}
			trigger={
				<Button size="sm" type="button" variant="ghost">
					<UserPlusIcon aria-hidden="true" data-icon="inline-start" />
					指派给…
				</Button>
			}
		/>
	);
}

export function RunCaseList(props: RunCaseListProps) {
	const collaboratorsByCaseId = useCollaboratorsByCaseId();
	const selectable = props.canConclude || props.canEditCases;

	return (
		<div className="flex min-h-0 min-w-0 flex-col gap-2 pt-2">
			<div className="flex items-start justify-between gap-1 pr-2">
				<RunCaseFilters
					filter={props.filter}
					moduleOptions={props.moduleOptions}
					onFilterChange={props.onFilterChange}
					projectId={props.projectId}
				/>
				<HintTooltip label="收起用例列表">
					<Button
						aria-label="收起用例列表"
						className="hidden shrink-0 lg:inline-flex"
						onClick={props.onCollapse}
						size="icon-sm"
						type="button"
						variant="ghost"
					>
						<PanelLeftCloseIcon />
					</Button>
				</HintTooltip>
			</div>
			<BulkToolbar
				assignMenu={<CheckedAssignMenu {...props} />}
				canConclude={props.canConclude}
				canEditCases={props.canEditCases}
				checkedCount={props.checkedIds.size}
				onAddCases={props.onAddCases}
				onBulkPass={props.onBulkPass}
				onRemoveCases={props.onRemoveCases}
				onToggleAll={props.onToggleAll}
				visibleCount={props.cases.length}
			/>
			<RunCaseScrollArea
				{...props}
				collaboratorsByCaseId={collaboratorsByCaseId}
				selectable={selectable}
			/>
		</div>
	);
}
