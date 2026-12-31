import type { UserRole } from "@automationstack/db/schema/users";

const MIN_USERNAME_LENGTH = 2;
const MAX_USERNAME_LENGTH = 32;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const USERNAME_PATTERN = /^\S+$/;

export const USERNAME_HINT = `${MIN_USERNAME_LENGTH}–${MAX_USERNAME_LENGTH} 个字符，不能包含空格`;

export const PASSWORD_HINT = `${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} 个字符`;

/** 平台角色的中文名称（CONTEXT.md）。 */
export const PLATFORM_ROLE_LABEL: Record<UserRole, string> = {
	admin: "管理员",
	developer: "开发",
	tester: "测试",
};

interface RoleOption {
	label: string;
	value: UserRole;
}

/** 按权限从低到高排列。测试和开发的权限相同。 */
export const PLATFORM_ROLE_OPTIONS: readonly RoleOption[] = [
	{ label: PLATFORM_ROLE_LABEL.tester, value: "tester" },
	{ label: PLATFORM_ROLE_LABEL.developer, value: "developer" },
	{ label: PLATFORM_ROLE_LABEL.admin, value: "admin" },
];

/** 用户菜单中可以改成的平台角色：当前角色以外的角色。 */
export function roleChangeTargets(current: UserRole): UserRole[] {
	return PLATFORM_ROLE_OPTIONS.map((option) => option.value).filter(
		(role) => role !== current
	);
}

export function validateUsername(value: string): string | null {
	const trimmed = value.trim();
	if (trimmed.length < MIN_USERNAME_LENGTH) {
		return `用户名至少 ${MIN_USERNAME_LENGTH} 个字符`;
	}
	if (trimmed.length > MAX_USERNAME_LENGTH) {
		return `用户名最多 ${MAX_USERNAME_LENGTH} 个字符`;
	}
	if (!USERNAME_PATTERN.test(trimmed)) {
		return "用户名不能包含空格";
	}
	return null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 只检查大致的格式，服务端做完整的检查。 */
export function validateEmail(value: string): string | null {
	return EMAIL_PATTERN.test(value.trim()) ? null : "请输入正确的邮箱地址";
}

export function validatePassword(value: string): string | null {
	if (value.length < MIN_PASSWORD_LENGTH) {
		return `密码至少 ${MIN_PASSWORD_LENGTH} 个字符`;
	}
	if (value.length > MAX_PASSWORD_LENGTH) {
		return `密码最多 ${MAX_PASSWORD_LENGTH} 个字符`;
	}
	return null;
}

export function isUserRole(value: string | null): value is UserRole {
	return PLATFORM_ROLE_OPTIONS.some((option) => option.value === value);
}

/** 用户菜单中需要确认的操作。set-role 把平台角色改成 role。 */
export type PlatformUserConfirm =
	| { kind: "disable" }
	| { kind: "restore" }
	| { kind: "set-role"; role: UserRole };
