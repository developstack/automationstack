import { and, eq, isNull, or, sql } from "drizzle-orm";

import { projectMembers } from "../schema/project-members";
import type { TestRun } from "../schema/test-runs";
import { users } from "../schema/users";
import type { DbTransaction } from "./repository-types";

/** 用户是否是项目成员，并且账号没有停用。 */
export async function isActiveProjectMemberInTx(
	tx: DbTransaction,
	projectId: string,
	userId: string
): Promise<boolean> {
	const [row] = await tx
		.select({ id: users.id })
		.from(projectMembers)
		.innerJoin(users, eq(users.id, projectMembers.userId))
		.where(
			and(
				eq(projectMembers.projectId, projectId),
				eq(projectMembers.userId, userId),
				isNull(users.disabledAt)
			)
		)
		.limit(1);
	return row !== undefined;
}

/** 能不能指派给这个人。取消指派和指派给自己总是可以：管理员可以不是项目成员。 */
export async function canAssignInTx(
	tx: DbTransaction,
	input: { actorId: string; assigneeId: string | null; projectId: string }
): Promise<boolean> {
	const { actorId, assigneeId, projectId } = input;
	return (
		assigneeId === null ||
		assigneeId === actorId ||
		(await isActiveProjectMemberInTx(tx, projectId, assigneeId))
	);
}

/**
 * 后来追加的用例默认指派给测试任务的创建者。
 * 创建者已停用，或不能再访问这个项目时返回 null，用例保持未指派。
 */
export async function defaultRunAssigneeInTx(
	tx: DbTransaction,
	run: Pick<TestRun, "createdBy" | "projectId">
): Promise<string | null> {
	if (run.createdBy === null) {
		return null;
	}
	const isMember = sql`exists (select 1 from ${projectMembers} where ${projectMembers.projectId} = ${run.projectId} and ${projectMembers.userId} = ${users.id})`;
	const [row] = await tx
		.select({ id: users.id })
		.from(users)
		.where(
			and(
				eq(users.id, run.createdBy),
				isNull(users.disabledAt),
				or(eq(users.role, "admin"), isMember)
			)
		)
		.limit(1);
	return row?.id ?? null;
}
