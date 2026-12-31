import { and, desc, eq, gt, sql } from "drizzle-orm";

import { db } from "../index";
import {
	type UserInvitation,
	userInvitations,
} from "../schema/user-invitations";
import { type User, type UserRole, users } from "../schema/users";

export interface PendingInvitation {
	createdAt: Date;
	email: string;
	expiresAt: Date;
	id: string;
	invitedByUsername: string | null;
	role: UserRole;
}

export function listInvitations(): Promise<PendingInvitation[]> {
	return db
		.select({
			createdAt: userInvitations.createdAt,
			email: userInvitations.email,
			expiresAt: userInvitations.expiresAt,
			id: userInvitations.id,
			invitedByUsername: users.username,
			role: userInvitations.role,
		})
		.from(userInvitations)
		.leftJoin(users, eq(users.id, userInvitations.invitedBy))
		.orderBy(desc(userInvitations.createdAt));
}

export async function getInvitationById(
	id: string
): Promise<UserInvitation | null> {
	const [row] = await db
		.select()
		.from(userInvitations)
		.where(eq(userInvitations.id, id))
		.limit(1);
	return row ?? null;
}

const usableToken = (tokenHash: string) =>
	and(
		eq(userInvitations.tokenHash, tokenHash),
		gt(userInvitations.expiresAt, sql`now()`)
	);

/** 没有过期的邀请。 */
export async function findUsableInvitation(
	tokenHash: string
): Promise<UserInvitation | null> {
	const [row] = await db
		.select()
		.from(userInvitations)
		.where(usableToken(tokenHash))
		.limit(1);
	return row ?? null;
}

/** 这个邮箱已经有邀请时返回 null。 */
export async function createInvitation(
	input: Pick<
		UserInvitation,
		"email" | "expiresAt" | "invitedBy" | "role" | "tokenHash"
	>
): Promise<UserInvitation | null> {
	const [row] = await db
		.insert(userInvitations)
		.values(input)
		.onConflictDoNothing({ target: userInvitations.email })
		.returning();
	return row ?? null;
}

/** 重发邀请时换成新的 token，旧链接失效。邀请已不存在时返回 false。 */
export async function renewInvitation(
	id: string,
	token: Pick<UserInvitation, "expiresAt" | "tokenHash">
): Promise<boolean> {
	const rows = await db
		.update(userInvitations)
		.set(token)
		.where(eq(userInvitations.id, id))
		.returning({ id: userInvitations.id });
	return rows.length > 0;
}

export async function deleteInvitation(id: string): Promise<boolean> {
	const rows = await db
		.delete(userInvitations)
		.where(eq(userInvitations.id, id))
		.returning({ id: userInvitations.id });
	return rows.length > 0;
}

export type AcceptInvitationResult =
	| { kind: "accepted"; user: User }
	| { kind: "email-taken" }
	| { kind: "invalid" }
	| { kind: "username-taken" };

/**
 * 用邀请创建账号，并删除邀请，在同一个事务中。
 * 用户名或邮箱已被占用时不删除邀请，用户可以换一个用户名再试。
 */
export function acceptInvitation(input: {
	passwordHash: string;
	tokenHash: string;
	username: string;
}): Promise<AcceptInvitationResult> {
	return db.transaction(async (tx): Promise<AcceptInvitationResult> => {
		const [invitation] = await tx
			.select()
			.from(userInvitations)
			.where(usableToken(input.tokenHash))
			.for("update");
		if (!invitation) {
			return { kind: "invalid" };
		}
		const [user] = await tx
			.insert(users)
			.values({
				email: invitation.email,
				passwordHash: input.passwordHash,
				role: invitation.role,
				username: input.username,
			})
			.onConflictDoNothing()
			.returning();
		if (!user) {
			const [sameEmail] = await tx
				.select({ id: users.id })
				.from(users)
				.where(eq(users.email, invitation.email));
			return { kind: sameEmail ? "email-taken" : "username-taken" };
		}
		await tx
			.delete(userInvitations)
			.where(eq(userInvitations.id, invitation.id));
		return { kind: "accepted", user };
	});
}
