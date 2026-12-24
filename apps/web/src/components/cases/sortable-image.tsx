import { Button } from "@automationstack/ui/components/button";
import { cn } from "@automationstack/ui/lib/utils";
import type { ReactNode } from "react";

import {
	SORT_KEY_SHORTCUTS,
	useSortableItem,
} from "@/components/media/use-sortable-item";

/** 预览中一张可以拖动的图片。放下后与落点的图片交换顺序，正文中的图片引用跟着改变。 */
export function SortableImage({
	children,
	id,
}: {
	children: ReactNode;
	id: string;
}) {
	const { isDragging, isDropTarget, itemProps } = useSortableItem(id);
	return (
		<Button
			aria-keyshortcuts={SORT_KEY_SHORTCUTS}
			aria-label="拖动用例插图调整顺序"
			className={cn(
				"block max-w-full cursor-grab touch-none rounded-md",
				isDragging && "relative z-10 cursor-grabbing opacity-80",
				isDropTarget && "ring-2 ring-primary"
			)}
			size="inline"
			type="button"
			variant="plain"
			{...itemProps}
		>
			{children}
		</Button>
	);
}
