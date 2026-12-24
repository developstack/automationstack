import { Button } from "@automationstack/ui/components/button";
import {
	ChevronDownIcon,
	ChevronUpIcon,
	PanelLeftOpenIcon,
} from "lucide-react";
import { type ReactNode, useCallback } from "react";

import { HintTooltip } from "@/components/interaction/hint-tooltip";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";

function RailButton({
	children,
	disabled = false,
	label,
	onClick,
}: {
	children: ReactNode;
	disabled?: boolean;
	label: string;
	onClick: () => void;
}) {
	return (
		<HintTooltip label={label}>
			<Button
				aria-disabled={disabled || undefined}
				aria-label={label}
				onClick={disabled ? undefined : onClick}
				size="icon-sm"
				type="button"
				variant="ghost"
			>
				{children}
			</Button>
		</HintTooltip>
	);
}

interface RunListRailProps {
	cases: readonly RunCaseDetail[];
	onExpand: () => void;
	onSelect: (runCaseId: string) => void;
	selectedRunCaseId: string | null;
}

/** 用例列表收起后的窄栏：展开列表，或者切换到上一条和下一条用例。 */
export function RunListRail({
	cases,
	onExpand,
	onSelect,
	selectedRunCaseId,
}: RunListRailProps) {
	const index = cases.findIndex(
		({ runCase }) => runCase.id === selectedRunCaseId
	);
	const previousId = cases[index - 1]?.runCase.id;
	const nextId = index === -1 ? undefined : cases[index + 1]?.runCase.id;
	const goPrevious = useCallback(() => {
		if (previousId !== undefined) {
			onSelect(previousId);
		}
	}, [onSelect, previousId]);
	const goNext = useCallback(() => {
		if (nextId !== undefined) {
			onSelect(nextId);
		}
	}, [nextId, onSelect]);
	return (
		<div className="hidden flex-col items-center gap-1 border-r px-1 pt-2 lg:flex">
			<RailButton label="展开用例列表" onClick={onExpand}>
				<PanelLeftOpenIcon />
			</RailButton>
			<RailButton
				disabled={previousId === undefined}
				label="上一条用例"
				onClick={goPrevious}
			>
				<ChevronUpIcon />
			</RailButton>
			<span className="numeric text-muted-foreground text-xs">
				{index + 1}/{cases.length}
			</span>
			<RailButton
				disabled={nextId === undefined}
				label="下一条用例"
				onClick={goNext}
			>
				<ChevronDownIcon />
			</RailButton>
		</div>
	);
}
