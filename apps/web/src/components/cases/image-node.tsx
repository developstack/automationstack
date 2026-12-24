import { cn } from "@automationstack/ui/lib/utils";
import type { ReactElement } from "react";

import { useCaseAttachments } from "@/components/cases/case-attachment-context";
import type { MarkdownImageUrls } from "@/components/cases/markdown-inline-render";
import { SortableImage } from "@/components/cases/sortable-image";
import { useSortableMedia } from "@/components/media/sortable-media";

const PLACEHOLDER_CLASS =
	"my-1 flex h-24 w-full max-w-xs items-center justify-center rounded-md border border-dashed text-muted-foreground text-xs";

function ImagePending({ pending }: { pending: boolean }): ReactElement {
	return (
		<span className={PLACEHOLDER_CLASS}>
			{pending ? "图片上传中…" : "图片加载中"}
		</span>
	);
}

function ImageUnavailable(): ReactElement {
	return (
		<span className={PLACEHOLDER_CLASS}>附件存储未配置，图片无法显示</span>
	);
}

function imageAlt(pending: boolean, failed: boolean): string {
	if (!pending) {
		return "用例插图";
	}
	return failed ? "用例插图（上传失败）" : "用例插图（上传中）";
}

export function ImageNode({
	attachmentId,
	imageUrls,
	pending,
}: {
	attachmentId: string;
	imageUrls: MarkdownImageUrls | undefined;
	pending: boolean;
}): ReactElement {
	const { uploads } = useCaseAttachments();
	const sortable = useSortableMedia();
	const url = imageUrls?.get(attachmentId);
	if (url === undefined) {
		return <ImagePending pending={pending} />;
	}
	if (url === null) {
		return <ImageUnavailable />;
	}
	const image = (
		// biome-ignore lint/correctness/useImageSize: 我们没有这张图的宽高——附件表只存 contentType/sizeBytes（服务端 HeadObject 读回来的），拿不到像素尺寸。填一个猜的宽高会给出错误的宽高比，那比不填更糟：图会先按错误比例撑开再跳回真实比例。上方的占位块已经预留了固定高度，把加载期的位移限制在「占位高度 → 真实高度」这一次。
		<img
			alt={imageAlt(pending, uploads.get(attachmentId)?.status === "failed")}
			className={cn(
				"my-1 block h-auto max-w-full rounded-md border",
				pending && "opacity-60"
			)}
			draggable={false}
			loading="lazy"
			src={url}
		/>
	);
	return sortable?.ids.includes(attachmentId) ? (
		<SortableImage id={attachmentId}>{image}</SortableImage>
	) : (
		image
	);
}
