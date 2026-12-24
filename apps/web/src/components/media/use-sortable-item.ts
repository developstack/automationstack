import { useDraggable, useDroppable } from "@dnd-kit/core";
import { type CSSProperties, type KeyboardEvent, useCallback } from "react";

import { useSortableMedia } from "@/components/media/sortable-media";

const ARROW_DELTA: Record<string, number | undefined> = {
	ArrowLeft: -1,
	ArrowRight: 1,
};

/** 告诉辅助技术可以用键盘调整顺序。 */
export const SORT_KEY_SHORTCUTS = "Alt+ArrowLeft Alt+ArrowRight";

/** Alt+← 和 Alt+→ 把文件与前一个或后一个交换位置。 */
function useSortKeys(id: string) {
	const group = useSortableMedia();
	return useCallback(
		(event: KeyboardEvent<HTMLElement>) => {
			const delta = ARROW_DELTA[event.key];
			if (group === null || !event.altKey || delta === undefined) {
				return;
			}
			event.preventDefault();
			event.stopPropagation();
			const over = group.ids[group.ids.indexOf(id) + delta];
			if (over !== undefined) {
				group.onMove(id, over);
			}
		},
		[group, id]
	);
}

/** 一个可以拖动的文件：外层元素的属性，以及它是不是正在拖动、是不是现在的落点。 */
export function useSortableItem(id: string) {
	const {
		isDragging,
		listeners,
		setNodeRef: setDragRef,
		transform,
	} = useDraggable({ id });
	const { isOver, setNodeRef: setDropRef } = useDroppable({ id });
	const ref = useCallback(
		(node: HTMLElement | null) => {
			setDragRef(node);
			setDropRef(node);
		},
		[setDragRef, setDropRef]
	);
	const onKeyDown = useSortKeys(id);
	const style: CSSProperties | undefined =
		transform === null
			? undefined
			: { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` };
	return {
		isDragging,
		isDropTarget: isOver && !isDragging,
		itemProps: { ...listeners, onKeyDown, ref, style },
	};
}
