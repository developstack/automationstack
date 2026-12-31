import { isLoginPathname } from "@/utils/session-expiry";

/** 除登录页以外，没有登录也能打开的页面。 */
const PUBLIC_PATHNAMES: ReadonlySet<string> = new Set([
	"/accept-invitation",
	"/forgot-password",
	"/reset-password",
	"/verify-email",
]);

const TRAILING_SLASH = /\/$/;

export function isPublicPathname(pathname: string): boolean {
	return (
		isLoginPathname(pathname) ||
		PUBLIC_PATHNAMES.has(pathname.replace(TRAILING_SLASH, ""))
	);
}
