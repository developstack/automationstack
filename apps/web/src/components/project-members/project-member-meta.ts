import { canAdministerProject } from "@automationstack/api/lib/project-access";
import type { UserRole } from "@automationstack/db/schema/users";

import { PLATFORM_ROLE_LABEL } from "@/components/platform-users/platform-user-meta";

export interface SessionIdentity {
	id: string;
	role: UserRole;
}

export interface ProjectMemberIdentity {
	platformRole: UserRole;
	userId: string;
}

/** 只有管理员能管理项目成员。与服务端共用 canAdministerProject，服务端也检查。 */
export function canManageProjectMembers(
	session: SessionIdentity | null
): boolean {
	return (
		session !== null && canAdministerProject({ platformRole: session.role })
	);
}

/** 成员列表中的角色。项目内没有角色，所以显示平台角色。 */
export function projectMemberLabelFor(member: {
	platformRole: UserRole;
}): string {
	return PLATFORM_ROLE_LABEL[member.platformRole];
}

/**
 * 当前用户在项目中的角色名称。管理员不加入项目也能进入，所以总是显示「管理员」。
 * 其他不在成员列表里的用户没有角色名称。
 */
export function viewerProjectRoleLabel(
	session: SessionIdentity,
	members: readonly ProjectMemberIdentity[]
): string | null {
	const inProject =
		session.role === "admin" ||
		members.some((member) => member.userId === session.id);
	return inProject ? PLATFORM_ROLE_LABEL[session.role] : null;
}
