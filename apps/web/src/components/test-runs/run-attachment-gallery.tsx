import { Button } from "@automationstack/ui/components/button";
import { type MouseEvent, useCallback, useMemo } from "react";

import type {
	MediaItem,
	MediaOpenHandler,
} from "@/components/media/media-item";
import { MediaLightbox } from "@/components/media/media-lightbox";
import { useMediaLightbox } from "@/components/media/use-media-lightbox";
import type { AttachmentListItem } from "@/components/test-runs/attachment-list";

export function isViewableImage(item: AttachmentListItem): boolean {
	return item.attachment.contentType.startsWith("image/") && item.url !== null;
}

interface GalleryItemProps {
	index: number;
	item: MediaItem;
	onOpen: MediaOpenHandler;
}

function GalleryItem({ index, item, onOpen }: GalleryItemProps) {
	const open = useCallback(
		(event: MouseEvent<HTMLButtonElement>) =>
			onOpen(index, event.currentTarget),
		[index, onOpen]
	);
	return (
		<li className="flex flex-col items-start gap-1">
			<Button onClick={open} size="inline" type="button" variant="plain">
				{/* biome-ignore lint/correctness/useImageSize: 附件表中没有像素尺寸。高度固定为 h-40，加载时只有宽度改变。长图有最小宽度，只显示顶部，否则会缩成一条线。 */}
				<img
					alt={item.name}
					className="h-40 w-auto min-w-24 max-w-80 rounded-md object-cover object-top outline outline-black/10 dark:outline-white/10"
					loading="lazy"
					src={item.url ?? undefined}
				/>
			</Button>
		</li>
	);
}

export interface AttachmentGalleryProps {
	items: readonly AttachmentListItem[];
}

/** 只读的图片附件：点击后在弹窗中查看大图。 */
export function AttachmentGallery({ items }: AttachmentGalleryProps) {
	const lightbox = useMediaLightbox();
	const images = useMemo(
		() =>
			items.map(
				({ attachment, url }): MediaItem => ({
					id: attachment.id,
					kind: "image",
					name: attachment.fileName,
					url,
				})
			),
		[items]
	);
	if (images.length === 0) {
		return null;
	}
	return (
		<>
			<ul className="flex flex-wrap items-start gap-2">
				{images.map((item, index) => (
					<GalleryItem
						index={index}
						item={item}
						key={item.id}
						onOpen={lightbox.open}
					/>
				))}
			</ul>
			<MediaLightbox
				items={images}
				onClose={lightbox.close}
				open={lightbox.state !== null}
				returnFocusTo={lightbox.state?.origin}
				startIndex={lightbox.state?.index ?? 0}
				titlePrefix="附件"
			/>
		</>
	);
}
