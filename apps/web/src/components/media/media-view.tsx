import {
	IMAGE_UNAVAILABLE_TEXT,
	MEDIA_NOTICE_CLASS,
	MediaImage,
} from "@/components/media/media-image";
import type { MediaItem } from "@/components/media/media-item";

/** 地址无法签发时的提示，按文件的种类。 */
const UNAVAILABLE_TEXT_BY_KIND: Record<MediaItem["kind"], string> = {
	image: IMAGE_UNAVAILABLE_TEXT,
	video: "录屏暂时无法显示",
};

/**
 * 大图浏览中的一个文件：图片异步加载，录屏用浏览器的播放控件。
 * 调用方用文件的 id 作为 key，切换文件时加载状态重新开始。
 */
export function MediaView({ item }: { item: MediaItem }) {
	if (item.url === null) {
		return (
			<p className={MEDIA_NOTICE_CLASS}>
				{UNAVAILABLE_TEXT_BY_KIND[item.kind]}
			</p>
		);
	}
	if (item.kind === "video") {
		return (
			// biome-ignore lint/a11y/useMediaCaption: 录屏是测试过程的画面，没有对白，所以没有字幕
			<video
				aria-label={item.name}
				className="mx-auto max-h-lightbox-media w-auto max-w-full rounded-lg"
				controls={true}
				preload="metadata"
				src={item.url}
			/>
		);
	}
	return <MediaImage name={item.name} url={item.url} />;
}
