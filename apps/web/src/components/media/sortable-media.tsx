import {
	type Announcements,
	closestCenter,
	DndContext,
	type DragEndEvent,
	PointerSensor,
	type ScreenReaderInstructions,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useMemo,
} from "react";

/** 移动距离超过这个值才开始拖动，所以点击仍然打开大图浏览。 */
const DRAG_ACTIVATION_DISTANCE_PX = 4;

/** 把 id 移到 overId 的位置。 */
export type MediaMoveHandler = (id: string, overId: string) => void;

interface SortableMediaValue {
	ids: readonly string[];
	onMove: MediaMoveHandler;
}

const SortableMediaContext = createContext<SortableMediaValue | null>(null);

/** 当前这一组可以拖动的文件。不在可以排序的组中时为 null。 */
export function useSortableMedia(): SortableMediaValue | null {
	return useContext(SortableMediaContext);
}

const instructions: ScreenReaderInstructions = {
	draggable: "按 Alt 加左方向键或右方向键调整顺序。",
};

function createAnnouncements(ids: readonly string[]): Announcements {
	const position = (id: string | number) =>
		`第 ${ids.indexOf(String(id)) + 1} 个`;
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

interface SortableMediaProps {
	children: ReactNode;
	/** 可以拖动的文件，按现在的顺序。 */
	ids: readonly string[];
	onMove: MediaMoveHandler;
}

/** 一组可以拖动排序的图片或录屏。组中的文件用 useSortableItem 接收拖动。 */
export function SortableMedia({ children, ids, onMove }: SortableMediaProps) {
	const sensors = useSensors(
		useSensor(PointerSensor, {
			activationConstraint: { distance: DRAG_ACTIVATION_DISTANCE_PX },
		})
	);
	const handleDragEnd = useCallback(
		({ active, over }: DragEndEvent) => {
			if (over !== null && over.id !== active.id) {
				onMove(String(active.id), String(over.id));
			}
		},
		[onMove]
	);
	const accessibility = useMemo(
		() => ({
			announcements: createAnnouncements(ids),
			screenReaderInstructions: instructions,
		}),
		[ids]
	);
	const value = useMemo(() => ({ ids, onMove }), [ids, onMove]);
	return (
		<DndContext
			accessibility={accessibility}
			collisionDetection={closestCenter}
			onDragEnd={handleDragEnd}
			sensors={sensors}
		>
			<SortableMediaContext value={value}>{children}</SortableMediaContext>
		</DndContext>
	);
}
