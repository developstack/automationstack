import { Button } from "@automationstack/ui/components/button";
import { Checkbox } from "@automationstack/ui/components/checkbox";
import { cn } from "@automationstack/ui/lib/utils";
import { useCallback, useEffect, useRef } from "react";

import { CaseCollaboratorsCell } from "@/components/cases/case-collaborators-cell";
import {
	type StepDropEdge,
	useStepRowDrag,
} from "@/components/cases/step-drag";
import { TruncatedText } from "@/components/interaction/truncated-text";
import { UserAvatar } from "@/components/layout/user-avatar";
import { StatusBadge } from "@/components/status/status-badge";
import { MOVE_KEY_SHORTCUTS } from "@/components/test-runs/run-case-drag";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import {
	RESULT_ICONS,
	RESULT_LABELS,
	RESULT_TEXT_CLASSES,
} from "@/components/test-runs/test-run-meta";
import type { CaseCollaborators } from "@/realtime/use-editing";

const DROP_EDGE_CLASS: Record<Exclude<StepDropEdge, null>, string> = {
	after: "before:bottom-0",
	before: "before:top-0",
};

function rowClass(drag: ReturnType<typeof useStepRowDrag>): string {
	return cn(
		"relative flex items-center gap-2 px-2",
		drag.isDragging && "z-10 rounded-md bg-card opacity-80 shadow-card",
		drag.dropEdge !== null &&
			"before:absolute before:inset-x-2 before:h-0.5 before:bg-primary",
		drag.dropEdge !== null && DROP_EDGE_CLASS[drag.dropEdge]
	);
}

/**
 * 选中的行滚回视野：打完结论自动跳下一条时，下一条可能在别的模块分组里，
 * 甚至刚被展开，不在视口内。jsdom 里没有 scrollIntoView，所以调用前先判断。
 */
function useSelectedRowRef(
	selected: boolean,
	setRowRef: (node: HTMLLIElement | null) => void
) {
	const rowRef = useRef<HTMLLIElement | null>(null);
	useEffect(() => {
		const row = rowRef.current;
		if (!(selected && row)) {
			return;
		}
		if (typeof row.scrollIntoView === "function") {
			row.scrollIntoView({ block: "nearest" });
		}
	}, [selected]);
	return useCallback(
		(node: HTMLLIElement | null) => {
			rowRef.current = node;
			setRowRef(node);
		},
		[setRowRef]
	);
}

function RunCaseRowContent({
	dimmed,
	item,
	onSelect,
	selected,
	sortable,
}: {
	dimmed: boolean;
	item: RunCaseDetail;
	onSelect: () => void;
	selected: boolean;
	sortable: boolean;
}) {
	const { assignee, runCase, testCase } = item;
	const Icon = RESULT_ICONS[runCase.result];

	return (
		<Button
			aria-current={selected ? "true" : undefined}
			aria-keyshortcuts={sortable ? MOVE_KEY_SHORTCUTS : undefined}
			className={cn(
				"flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent",
				selected && "bg-accent"
			)}
			onClick={onSelect}
			type="button"
			variant="plain"
		>
			<Icon
				aria-hidden="true"
				className={cn(
					"icon-stroke-regular size-4 shrink-0",
					RESULT_TEXT_CLASSES[runCase.result]
				)}
			/>
			<span className="sr-only">{RESULT_LABELS[runCase.result]}</span>
			<TruncatedText
				className={cn("flex-1", dimmed && !selected && "text-muted-foreground")}
				text={testCase.name}
			/>
			<StatusBadge kind="priority" value={testCase.priority} />
			{assignee === null ? null : (
				<span className="shrink-0" title={`指派给 ${assignee.username}`}>
					<UserAvatar className="size-5" user={assignee} />
					<span className="sr-only">指派给 {assignee.username}</span>
				</span>
			)}
		</Button>
	);
}

export interface RunCaseRowProps {
	checked: boolean;
	collaborators: CaseCollaborators | undefined;
	/** 用例不是指派给当前用户的，名称颜色变淡。 */
	dimmed: boolean;
	/** 在本组中的位置，从 0 开始。 */
	index: number;
	item: RunCaseDetail;
	onSelect: (runCaseId: string) => void;
	onToggleChecked: (runCaseId: string) => void;
	selectable: boolean;
	selected: boolean;
	/** 可以拖动这一行调整顺序。 */
	sortable: boolean;
}

function useRowHandlers(
	runCaseId: string,
	{
		onSelect,
		onToggleChecked,
	}: Pick<RunCaseRowProps, "onSelect" | "onToggleChecked">
) {
	const handleSelect = useCallback(
		() => onSelect(runCaseId),
		[onSelect, runCaseId]
	);
	const handleToggle = useCallback(
		() => onToggleChecked(runCaseId),
		[onToggleChecked, runCaseId]
	);
	return { handleSelect, handleToggle };
}

export function RunCaseRow({
	checked,
	collaborators,
	dimmed,
	index,
	item,
	onSelect,
	onToggleChecked,
	selectable,
	selected,
	sortable,
}: RunCaseRowProps) {
	const { runCase, testCase } = item;
	const drag = useStepRowDrag(runCase.id, index);
	const setRef = useSelectedRowRef(selected, drag.setRowRef);
	const { handleSelect, handleToggle } = useRowHandlers(runCase.id, {
		onSelect,
		onToggleChecked,
	});

	return (
		<li
			className={rowClass(drag)}
			data-run-case-id={runCase.id}
			ref={setRef}
			style={drag.style}
			{...(sortable ? drag.handle.listeners : undefined)}
		>
			{selectable ? (
				<Checkbox
					aria-label={`选择用例 ${testCase.name}`}
					checked={checked}
					onCheckedChange={handleToggle}
				/>
			) : null}
			<RunCaseRowContent
				dimmed={dimmed}
				item={item}
				onSelect={handleSelect}
				selected={selected}
				sortable={sortable}
			/>
			{collaborators ? (
				<CaseCollaboratorsCell collaborators={collaborators} />
			) : null}
		</li>
	);
}
