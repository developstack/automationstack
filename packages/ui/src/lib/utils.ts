import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// theme.css 的字号层级和阴影令牌。不登记的话，tailwind-merge 把 text-page-title
// 和 shadow-card 当成颜色，合并时会丢掉不冲突的类，或者留下冲突的类。
// kbd-hint、presence-label 和 tree-1 到 tree-3 是 apps/web 的 index.css 中的字号。
// tree-* 不登记时，模块树名称的 text-tree-* 和后面的 text-muted-foreground 合并，字号的类被丢掉。
// lightbox 是 apps/web 的 index.css 中大图浏览弹窗的最大宽度，必须替换 DialogContent 的 sm:max-w-md。
const twMerge = extendTailwindMerge({
	extend: {
		theme: {
			container: ["lightbox"],
			shadow: ["card", "popover"],
			text: [
				"page-title",
				"card-title",
				"body",
				"caption",
				"kbd-hint",
				"presence-label",
				"tree-1",
				"tree-2",
				"tree-3",
			],
		},
	},
});

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}
