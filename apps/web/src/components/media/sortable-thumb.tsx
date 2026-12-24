import { cn } from "@automationstack/ui/lib/utils";

import type {
	MediaItem,
	MediaOpenHandler,
} from "@/components/media/media-item";
import { MediaThumb } from "@/components/media/media-thumb";
import { useSortableItem } from "@/components/media/use-sortable-item";

/** 缩略图条中一个可以拖动的缩略图。放下后占用落点的位置，落点有外框。 */
export function SortableThumb({
	index,
	item,
	onOpen,
}: {
	index: number;
	item: MediaItem;
	onOpen: MediaOpenHandler;
}) {
	const { isDragging, isDropTarget, itemProps } = useSortableItem(item.id);
	return (
		<li
			className={cn(
				"cursor-grab touch-none rounded-md",
				isDragging && "relative z-10 cursor-grabbing opacity-80",
				isDropTarget && "ring-2 ring-primary"
			)}
			{...itemProps}
		>
			<MediaThumb index={index} item={item} onOpen={onOpen} sortable={true} />
		</li>
	);
}
