import { and, eq, isNull } from "drizzle-orm";

import { projectMembers } from "../schema/project-members";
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
