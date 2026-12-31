import {
	type Announcements,
	closestCenter,
	DndContext,
	type DragEndEvent,
	MouseSensor,
	type ScreenReaderInstructions,
	TouchSensor,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import {
	type KeyboardEvent,
	type ReactNode,
	useCallback,
	useMemo,
} from "react";

import type { MoveRunCase } from "@/components/test-runs/use-run-case-order";

const DRAG_ACTIVATION_DISTANCE_PX = 4;
/** 触屏上长按才开始拖动，所以手指仍然可以滚动列表。 */
const TOUCH_ACTIVATION = { delay: 250, tolerance: 5 };

const MOVE_DELTAS: Record<string, number | undefined> = {
	ArrowDown: 1,
	ArrowUp: -1,
};

export const MOVE_KEY_SHORTCUTS = "Alt+ArrowUp Alt+ArrowDown";

const instructions: ScreenReaderInstructions = {
	draggable: "按 Alt 加上方向键或下方向键调整用例顺序。",
};

function createAnnouncements(ids: readonly string[]): Announcements {
	const position = (id: string | number) =>
		`第 ${ids.indexOf(String(id)) + 1} 条`;
	return {
		onDragCancel: () => "已取消拖动，顺序不变。",
		onDragEnd: ({ active, over }) =>
			over === null || over.id === active.id
				? "已放下，顺序不变。"
				: `已把${position(active.id)}放到${position(over.id)}的位置。`,
		onDragOver: ({ over }) =>
			over === null ? "当前没有落点。" : `落点：${position(over.id)}。`,
		onDragStart: ({ active }) => `已拿起${position(active.id)}。`,
	};
}

interface RunCaseDragAreaProps {
	children: ReactNode;
	/** 同一个模块中显示的用例，按现在的顺序。 */
	ids: readonly string[];
	onMove: MoveRunCase;
}

/** Alt 加上下方向键：把获得焦点的用例移动一行。 */
function useMoveKeys(ids: readonly string[], onMove: MoveRunCase) {
	return useCallback(
		(event: KeyboardEvent<HTMLElement>) => {
			const delta = MOVE_DELTAS[event.key];
			const id = (event.target as HTMLElement).closest<HTMLElement>(
				"[data-run-case-id]"
			)?.dataset.runCaseId;
			if (!event.altKey || delta === undefined || id === undefined) {
				return;
			}
			event.preventDefault();
			const over = ids[ids.indexOf(id) + delta];
			if (over !== undefined) {
				onMove(id, over);
			}
		},
		[ids, onMove]
	);
}

/** 一个模块的用例可以在这个区域中拖动排序。用例不能拖到其他模块。 */
export function RunCaseDragArea({
	children,
	ids,
	onMove,
}: RunCaseDragAreaProps) {
	const sensors = useSensors(
		useSensor(MouseSensor, {
			activationConstraint: { distance: DRAG_ACTIVATION_DISTANCE_PX },
		}),
		useSensor(TouchSensor, { activationConstraint: TOUCH_ACTIVATION })
	);
	const handleDragEnd = useCallback(
		({ active, over }: DragEndEvent) => {
			if (over !== null && over.id !== active.id) {
				onMove(String(active.id), String(over.id));
			}
		},
		[onMove]
	);
	const handleKeyDown = useMoveKeys(ids, onMove);
	const accessibility = useMemo(
		() => ({
			announcements: createAnnouncements(ids),
			screenReaderInstructions: instructions,
		}),
		[ids]
	);
	return (
		<DndContext
			accessibility={accessibility}
			collisionDetection={closestCenter}
			onDragEnd={handleDragEnd}
			sensors={sensors}
		>
			{/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: 只接收行内按钮冒泡的快捷键，自己不能获得焦点 */}
			{/* biome-ignore lint/a11y/noStaticElementInteractions: 同上 */}
			<div onKeyDown={handleKeyDown}>{children}</div>
		</DndContext>
	);
}
