import { SECONDARY_PANEL_COOKIE } from "@automationstack/ui/components/secondary-panel-context";
import { SIDEBAR_COOKIE } from "@automationstack/ui/components/sidebar-context";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

const cookieHeader = createIsomorphicFn()
	.client(() => document.cookie)
	.server(() => getRequestHeader("cookie") ?? "");

/** 读取一个界面偏好的 cookie。服务端和浏览器读到相同的值，所以首次显示不跳动。 */
export function readPreferenceCookie(cookieName: string): string | null {
	for (const part of cookieHeader().split(";")) {
		const [name, value] = part.split("=");
		if (name?.trim() === cookieName) {
			return value?.trim() ?? null;
		}
	}
	return null;
}

export function readPanelDefaultOpen(cookieName: string): boolean {
	return readPreferenceCookie(cookieName) !== "false";
}

export function readSidebarDefaultOpen(): boolean {
	return readPanelDefaultOpen(SIDEBAR_COOKIE);
}

export function readSecondaryPanelDefaultOpen(): boolean {
	return readPanelDefaultOpen(SECONDARY_PANEL_COOKIE);
}
