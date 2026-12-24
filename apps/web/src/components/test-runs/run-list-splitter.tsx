import {
	type KeyboardEvent,
	type PointerEvent,
	useCallback,
	useRef,
} from "react";

import {
	RUN_LIST_DEFAULT_WIDTH,
	RUN_LIST_MAX_WIDTH,
	RUN_LIST_MIN_WIDTH,
	type RunListPaneControl,
} from "@/components/test-runs/run-list-pane";

const KEY_STEP_PX = 16;

interface DragStart {
	width: number;
	x: number;
}

function useSplitterDrag({
	commitWidth,
	setWidth,
}: Pick<RunListPaneControl, "commitWidth" | "setWidth">) {
	const startRef = useRef<DragStart | null>(null);
	const widthAt = (event: PointerEvent<HTMLElement>, start: DragStart) =>
		start.width + event.clientX - start.x;
	return {
		onPointerCancel: () => {
			startRef.current = null;
		},
		onPointerDown: (event: PointerEvent<HTMLElement>) => {
			const list = event.currentTarget.previousElementSibling;
			if (event.button !== 0 || list === null) {
				return;
			}
			event.preventDefault();
			event.currentTarget.setPointerCapture(event.pointerId);
			// 窗口较窄时左栏比保存的宽度小，所以从实际的宽度开始
			startRef.current = {
				width: list.getBoundingClientRect().width,
				x: event.clientX,
			};
		},
		onPointerMove: (event: PointerEvent<HTMLElement>) => {
			if (startRef.current !== null) {
				setWidth(widthAt(event, startRef.current));
			}
		},
		onPointerUp: (event: PointerEvent<HTMLElement>) => {
			const start = startRef.current;
			startRef.current = null;
			// 没有移动时不保存，所以单击和双击不改变宽度
			if (start !== null && event.clientX !== start.x) {
				commitWidth(widthAt(event, start));
			}
		},
	};
}

/** 用例列表和右侧内容之间的分隔条：拖动或按左右方向键改变列表的宽度，双击恢复默认宽度。 */
export function RunListSplitter({ pane }: { pane: RunListPaneControl }) {
	const { commitWidth, setWidth, width } = pane;
	const drag = useSplitterDrag({ commitWidth, setWidth });
	const handleKeyDown = useCallback(
		(event: KeyboardEvent<HTMLElement>) => {
			const next = {
				ArrowLeft: width - KEY_STEP_PX,
				ArrowRight: width + KEY_STEP_PX,
				End: RUN_LIST_MAX_WIDTH,
				Home: RUN_LIST_MIN_WIDTH,
			}[event.key];
			if (next !== undefined) {
				event.preventDefault();
				event.stopPropagation();
				commitWidth(next);
			}
		},
		[commitWidth, width]
	);
	const handleReset = useCallback(
		() => commitWidth(RUN_LIST_DEFAULT_WIDTH),
		[commitWidth]
	);
	return (
		<hr
			aria-label="用例列表的宽度"
			aria-orientation="vertical"
			aria-valuemax={RUN_LIST_MAX_WIDTH}
			aria-valuemin={RUN_LIST_MIN_WIDTH}
			aria-valuenow={width}
			className="hidden h-full w-1.5 cursor-col-resize touch-none border-0 border-l bg-transparent outline-none transition-colors hover:bg-primary/20 focus-visible:bg-primary/40 active:bg-primary/40 lg:block"
			onDoubleClick={handleReset}
			onKeyDown={handleKeyDown}
			tabIndex={0}
			title="拖动调整宽度，双击恢复默认宽度"
			{...drag}
		/>
	);
}
