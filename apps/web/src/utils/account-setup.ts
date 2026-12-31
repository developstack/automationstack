import { EMAIL_REQUIRED } from "@automationstack/api/auth/email-gate";
import { PASSWORD_CHANGE_REQUIRED } from "@automationstack/api/auth/password-change-gate";
import type { UserRole } from "@automationstack/db/schema/users";
import { ORPCError } from "@orpc/client";

export const CHANGE_PASSWORD_PATHNAME = "/change-password";
export const ADD_EMAIL_PATHNAME = "/add-email";
const MAIL_SETTINGS_PATHNAME = "/settings/mail";

const TRAILING_SLASH = /\/$/;

interface AccountSetupUser {
	emailRequired: boolean;
	mustChangePassword: boolean;
	role: UserRole;
}

type AccountSetupPathname =
	| typeof ADD_EMAIL_PATHNAME
	| typeof CHANGE_PASSWORD_PATHNAME;

/** 用户使用平台前必须先完成的页面：先修改密码，再补充邮箱。都完成时为 null。 */
export function accountSetupPathname(
	user: AccountSetupUser
): AccountSetupPathname | null {
	if (user.mustChangePassword) {
		return CHANGE_PASSWORD_PATHNAME;
	}
	return user.emailRequired ? ADD_EMAIL_PATHNAME : null;
}

export function isAccountSetupPathname(pathname: string): boolean {
	const path = pathname.replace(TRAILING_SLASH, "");
	return path === CHANGE_PASSWORD_PATHNAME || path === ADD_EMAIL_PATHNAME;
}

/** 打开 pathname 时必须跳到的页面。不需要跳转时为 null。 */
export function accountSetupRedirect(
	user: AccountSetupUser,
	pathname: string
): AccountSetupPathname | null {
	const required = accountSetupPathname(user);
	const path = pathname.replace(TRAILING_SLASH, "");
	if (required === null || path === required) {
		return null;
	}
	// 邮件设置有错误时，管理员收不到验证邮件，所以必须能打开邮件设置。
	const canFixMail =
		required === ADD_EMAIL_PATHNAME &&
		user.role === "admin" &&
		path === MAIL_SETTINGS_PATHNAME;
	return canFixMail ? null : required;
}

/** 服务端要求先修改密码或补充邮箱。这不是会话过期，不能跳到登录页。 */
export function isAccountSetupRequiredError(error: unknown): boolean {
	return (
		error instanceof ORPCError &&
		(error.code === PASSWORD_CHANGE_REQUIRED || error.code === EMAIL_REQUIRED)
	);
}

type AccountSetupRequiredHandler = () => Promise<void>;

let handleAccountSetupRequired: AccountSetupRequiredHandler | null = null;
let redirecting = false;

export function setAccountSetupRequiredHandler(
	handler: AccountSetupRequiredHandler | null
): void {
	handleAccountSetupRequired = handler;
}

/** 多条查询同时收到这个错误时，只跳转一次。跳转结束后允许再次触发。 */
export function notifyAccountSetupRequired(): void {
	if (redirecting || handleAccountSetupRequired === null) {
		return;
	}
	redirecting = true;
	handleAccountSetupRequired()
		.catch(() => undefined)
		.finally(() => {
			redirecting = false;
		});
}
