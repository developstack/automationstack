import { memo, useMemo } from "react";

import { RunCaseDragArea } from "@/components/test-runs/run-case-drag";
import { RunCaseRow } from "@/components/test-runs/run-case-row";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import type { MoveRunCase } from "@/components/test-runs/use-run-case-order";
import type { CaseCollaborators } from "@/realtime/use-editing";

const MemoRunCaseRow = memo(RunCaseRow);

export interface RunCaseRowContext {
	checkedIds: ReadonlySet<string>;
	collaboratorsByCaseId: ReadonlyMap<string, CaseCollaborators>;
	/** 不是指派给这个用户的用例颜色变淡。为 null 时全部正常显示。 */
	highlightUserId: string | null;
	/** 为 null 时不能调整顺序（例如测试任务已锁定）。 */
	onMoveCase: MoveRunCase | null;
	onSelect: (runCaseId: string) => void;
	onToggleChecked: (runCaseId: string) => void;
	selectable: boolean;
	selectedRunCaseId: string | null;
}

export interface RunCaseRowsProps extends RunCaseRowContext {
	cases: readonly RunCaseDetail[];
}

/** 一组用例的行，可以拖动排序。滚动容器和分组由调用方提供，这里只负责排布。 */
export function RunCaseRows({
	cases,
	checkedIds,
	collaboratorsByCaseId,
	highlightUserId,
	onMoveCase,
	onSelect,
	onToggleChecked,
	selectable,
	selectedRunCaseId,
}: RunCaseRowsProps) {
	const ids = useMemo(() => cases.map((item) => item.runCase.id), [cases]);
	const sortable = onMoveCase !== null && cases.length > 1;
	const list = (
		<ul className="flex flex-col">
			{cases.map((item, index) => (
				<MemoRunCaseRow
					checked={checkedIds.has(item.runCase.id)}
					collaborators={collaboratorsByCaseId.get(item.testCase.id)}
					dimmed={
						highlightUserId !== null &&
						item.runCase.assigneeId !== highlightUserId
					}
					index={index}
					item={item}
					key={item.runCase.id}
					onSelect={onSelect}
					onToggleChecked={onToggleChecked}
					selectable={selectable}
					selected={item.runCase.id === selectedRunCaseId}
					sortable={sortable}
				/>
			))}
		</ul>
	);
	return sortable ? (
		<RunCaseDragArea ids={ids} onMove={onMoveCase}>
			{list}
		</RunCaseDragArea>
	) : (
		list
	);
}
