import { Button } from "@automationstack/ui/components/button";
import { cn } from "@automationstack/ui/lib/utils";
import { ZoomInIcon, ZoomOutIcon } from "lucide-react";
import { type SyntheticEvent, useCallback, useState } from "react";

export const MEDIA_NOTICE_CLASS =
	"flex h-40 items-center justify-center rounded-lg border border-dashed text-muted-foreground";

export const IMAGE_UNAVAILABLE_TEXT = "图片暂时无法显示";

/** 长边是短边的这么多倍时是长图。手机截图大约是 2.2 倍，不是长图。 */
const LONG_IMAGE_RATIO = 2.5;

type ImageShape = "long" | "regular" | "wide";

interface ImageState {
	/** 图片被缩小了，可以放大查看。 */
	canZoom: boolean;
	load: "error" | "loaded" | "loading";
	shape: ImageShape;
	zoomed: boolean;
}

const LOADING: ImageState = {
	canZoom: false,
	load: "loading",
	shape: "regular",
	zoomed: false,
};

function shapeOf({ naturalHeight, naturalWidth }: HTMLImageElement) {
	if (naturalHeight >= naturalWidth * LONG_IMAGE_RATIO) {
		return "long";
	}
	return naturalWidth >= naturalHeight * LONG_IMAGE_RATIO ? "wide" : "regular";
}

/** 图片这时按窗口缩小显示，所以显示的宽度小于原图时，可以放大。长图直接放大。 */
function loadedState(image: HTMLImageElement): ImageState {
	const canZoom = image.naturalWidth > image.clientWidth;
	const shape = shapeOf(image);
	return {
		canZoom,
		load: "loaded",
		shape,
		zoomed: canZoom && shape !== "regular",
	};
}

/**
 * 图片可能在 onLoad 和 onError 绑定前已经完成，例如缓存中的图片或缓存中的 404。
 * 所以挂载时也检查一次：完成并且有宽度表示加载成功，完成但没有宽度表示加载失败。
 */
function useImageState() {
	const [state, setState] = useState(LOADING);
	const handleLoad = useCallback(
		(event: SyntheticEvent<HTMLImageElement>) =>
			setState(loadedState(event.currentTarget)),
		[]
	);
	const handleError = useCallback(
		() => setState({ ...LOADING, load: "error" }),
		[]
	);
	const imageRef = useCallback((node: HTMLImageElement | null) => {
		if (node?.complete) {
			setState(
				node.naturalWidth > 0
					? loadedState(node)
					: { ...LOADING, load: "error" }
			);
		}
	}, []);
	const toggleZoom = useCallback(
		() => setState((current) => ({ ...current, zoomed: !current.zoomed })),
		[]
	);
	return { handleError, handleLoad, imageRef, state, toggleZoom };
}

/** 放大时，竖的长图与弹窗同宽，只需要上下滚动；其他图片显示原始大小。 */
function imageSizeClass({ shape, zoomed }: ImageState): string {
	if (!zoomed) {
		return "max-h-lightbox-media max-w-full object-contain";
	}
	return shape === "long" ? "h-auto max-w-full" : "h-auto max-w-none";
}

function ZoomButton({
	onClick,
	zoomed,
}: {
	onClick: () => void;
	zoomed: boolean;
}) {
	const Icon = zoomed ? ZoomOutIcon : ZoomInIcon;
	return (
		<Button
			className="absolute top-2 right-4 bg-popover shadow-popover"
			onClick={onClick}
			size="sm"
			type="button"
			variant="outline"
		>
			<Icon aria-hidden="true" data-icon="inline-start" />
			{zoomed ? "适应窗口" : "放大查看"}
		</Button>
	);
}

/**
 * 大图浏览中的图片。普通图片缩小到窗口中能看到全图，长图放大并可以滚动，两种方式可以切换。
 * 原图可能很大。异步解码使弹窗立即打开；图片加载完成前显示「图片加载中」。
 */
export function MediaImage({ name, url }: { name: string; url: string }) {
	const { handleError, handleLoad, imageRef, state, toggleZoom } =
		useImageState();
	if (state.load === "error") {
		return <p className={MEDIA_NOTICE_CLASS}>{IMAGE_UNAVAILABLE_TEXT}</p>;
	}
	const loaded = state.load === "loaded";
	return (
		<div aria-busy={!loaded} className="relative min-h-40">
			{loaded ? null : (
				<p className={cn(MEDIA_NOTICE_CLASS, "absolute inset-0 border-none")}>
					图片加载中
				</p>
			)}
			<section
				aria-label={state.zoomed ? "图片，可以滚动" : undefined}
				className={cn(
					state.zoomed && "max-h-lightbox-media overflow-auto rounded-lg"
				)}
				tabIndex={state.zoomed ? 0 : undefined}
			>
				{/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: onLoad 和 onError 是图片的加载事件，不是用户操作，所以不需要交互语义 */}
				<img
					alt={name}
					className={cn(
						"mx-auto w-auto rounded-lg transition-opacity duration-150",
						imageSizeClass(state),
						loaded ? "opacity-100" : "opacity-0"
					)}
					decoding="async"
					height={600}
					onError={handleError}
					onLoad={handleLoad}
					ref={imageRef}
					src={url}
					width={800}
				/>
			</section>
			{state.canZoom ? (
				<ZoomButton onClick={toggleZoom} zoomed={state.zoomed} />
			) : null}
		</div>
	);
}
