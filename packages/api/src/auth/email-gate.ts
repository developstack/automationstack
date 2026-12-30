/**
 * 「必须补充邮箱」闸门（ADR 0016）。
 * 这个文件不导入服务端依赖：apps/web 也从这里读取错误码。
 */

/** 没有邮箱的用户调用其他接口时返回的 ORPCError code。HTTP 状态为 403。 */
export const EMAIL_REQUIRED = "EMAIL_REQUIRED";

export const EMAIL_REQUIRED_STATUS = 403;

export const EMAIL_REQUIRED_MESSAGE = "请先补充邮箱，然后才能继续使用";

const EXEMPT_PATHS: ReadonlySet<string> = new Set([
	"auth.changePassword",
	"auth.logout",
	"auth.me",
	"profile.requestEmailChange",
]);

/** 邮件设置有错误时，管理员收不到验证邮件，所以必须能修改邮件设置。 */
const EXEMPT_ROUTER = "mailSettings";

/** 必须补充邮箱的用户能否调用这个接口。path 是 oRPC 的路由路径。 */
export function isEmailGateExempt(path: readonly string[]): boolean {
	return path[0] === EXEMPT_ROUTER || EXEMPT_PATHS.has(path.join("."));
}
