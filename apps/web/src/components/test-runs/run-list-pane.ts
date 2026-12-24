import { useCallback, useState } from "react";

import { readPreferenceCookie } from "@/components/layout/sidebar-state";

const COOKIE = "run_list_pane";
const COOKIE_MAX_AGE_SECONDS = 31_536_000;
const SEPARATOR = ".";
const CLOSED = "closed";

export const RUN_LIST_MIN_WIDTH = 288;
export const RUN_LIST_MAX_WIDTH = 720;
export const RUN_LIST_DEFAULT_WIDTH = 384;

export interface RunListPane {
	open: boolean;
	/** 左栏的宽度，单位是 px。 */
	width: number;
}

export function clampRunListWidth(width: number): number {
	return Math.round(
		Math.min(Math.max(width, RUN_LIST_MIN_WIDTH), RUN_LIST_MAX_WIDTH)
	);
}

/** cookie 的内容：宽度，收起时后面加 .closed。例如 384 或 384.closed。 */
export function parseRunListPane(value: string | null): RunListPane {
	const [width = "", state] = (value ?? "").split(SEPARATOR);
	const parsed = Number.parseInt(width, 10);
	return {
		open: state !== CLOSED,
		width: Number.isNaN(parsed)
			? RUN_LIST_DEFAULT_WIDTH
			: clampRunListWidth(parsed),
	};
}

export function formatRunListPane({ open, width }: RunListPane): string {
	return open ? String(width) : `${width}${SEPARATOR}${CLOSED}`;
}

function persist(pane: RunListPane): void {
	// biome-ignore lint/suspicious/noDocumentCookie: 只写一个不敏感的界面偏好，与侧栏的展开状态相同
	document.cookie = `${COOKIE}=${formatRunListPane(pane)}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
}

export interface RunListPaneControl extends RunListPane {
	close: () => void;
	/** 拖动结束，保存宽度。 */
	commitWidth: (width: number) => void;
	expand: () => void;
	/** 拖动中，只改变宽度，不保存。 */
	setWidth: (width: number) => void;
}

/** 执行页左栏的宽度和展开状态。保存在这台电脑的浏览器中，对所有测试任务有效。 */
export function useRunListPane(): RunListPaneControl {
	const [pane, setPane] = useState<RunListPane>(() =>
		parseRunListPane(readPreferenceCookie(COOKIE))
	);
	const save = useCallback((next: RunListPane) => {
		setPane(next);
		persist(next);
	}, []);
	const { width } = pane;
	return {
		...pane,
		close: useCallback(() => save({ open: false, width }), [save, width]),
		commitWidth: useCallback(
			(next: number) => save({ open: true, width: clampRunListWidth(next) }),
			[save]
		),
		expand: useCallback(() => save({ open: true, width }), [save, width]),
		setWidth: useCallback(
			(next: number) => setPane({ open: true, width: clampRunListWidth(next) }),
			[]
		),
	};
}
