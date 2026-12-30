import { and, eq, gt, isNull, lt, ne, sql } from "drizzle-orm";

import { db } from "../index";
import { emailChangeRequests } from "../schema/email-change-requests";
import { passwordResetTokens } from "../schema/password-reset-tokens";
import { userAvatars } from "../schema/user-avatars";
import { userInvitations } from "../schema/user-invitations";
import { type User, users } from "../schema/users";

export type UpdateUsernameResult =
	| { kind: "ok"; user: User }
	| { kind: "username-taken" };

/** 修改用户名。以前写入用例和版本记录的名字不变。 */
export function updateUsername(
	id: string,
	username: string
): Promise<UpdateUsernameResult> {
	return db.transaction(async (tx): Promise<UpdateUsernameResult> => {
		const [owner] = await tx
			.select({ id: users.id })
			.from(users)
			.where(and(eq(users.username, username), ne(users.id, id)));
		if (owner) {
			return { kind: "username-taken" };
		}
		const [user] = await tx
			.update(users)
			.set({ username })
			.where(eq(users.id, id))
			.returning();
		if (!user) {
			throw new Error("修改用户名时，账号已不存在");
		}
		return { kind: "ok", user };
	});
}

/** 保存新头像，替换旧头像。返回新头像的 id。 */
export function saveUserAvatar(input: {
	contentType: string;
	data: string;
	userId: string;
}): Promise<string> {
	return db.transaction(async (tx) => {
		const id = crypto.randomUUID();
		const { contentType, data, userId } = input;
		await tx
			.insert(userAvatars)
			.values({ contentType, data, id, userId })
			.onConflictDoUpdate({
				set: { contentType, createdAt: new Date(), data, id },
				target: userAvatars.userId,
			});
		await tx.update(users).set({ avatarId: id }).where(eq(users.id, userId));
		return id;
	});
}

export async function deleteUserAvatar(userId: string): Promise<void> {
	await db.transaction(async (tx) => {
		await tx.delete(userAvatars).where(eq(userAvatars.userId, userId));
		await tx.update(users).set({ avatarId: null }).where(eq(users.id, userId));
	});
}

export async function getUserAvatar(
	id: string
): Promise<{ contentType: string; data: string } | null> {
	const [row] = await db
		.select({ contentType: userAvatars.contentType, data: userAvatars.data })
		.from(userAvatars)
		.where(eq(userAvatars.id, id))
		.limit(1);
	return row ?? null;
}

/**
 * 保存等待验证的邮箱，替换旧的。
 * 旧的在 cooldownStart 之后创建时不替换，并返回 false：防止连续发送邮件。
 */
export async function saveEmailChangeRequest(input: {
	cooldownStart: Date;
	createdAt: Date;
	email: string;
	expiresAt: Date;
	tokenHash: string;
	userId: string;
}): Promise<boolean> {
	const { cooldownStart, ...values } = input;
	const { userId: _userId, ...changes } = values;
	const rows = await db
		.insert(emailChangeRequests)
		.values(values)
		.onConflictDoUpdate({
			set: changes,
			setWhere: lt(emailChangeRequests.createdAt, cooldownStart),
			target: emailChangeRequests.userId,
		})
		.returning({ userId: emailChangeRequests.userId });
	return rows.length > 0;
}

/** 邮件没有发出时删除，用户可以马上重试。 */
export async function deleteEmailChangeRequest(
	tokenHash: string
): Promise<void> {
	await db
		.delete(emailChangeRequests)
		.where(eq(emailChangeRequests.tokenHash, tokenHash));
}

const usableToken = (tokenHash: string) =>
	and(
		eq(emailChangeRequests.tokenHash, tokenHash),
		gt(emailChangeRequests.expiresAt, sql`now()`)
	);

/** 验证链接对应的用户名和新邮箱。链接无效、已过期或用户已停用时返回 null。 */
export async function findEmailChangeRequest(
	tokenHash: string
): Promise<{ email: string; username: string } | null> {
	const [row] = await db
		.select({ email: emailChangeRequests.email, username: users.username })
		.from(emailChangeRequests)
		.innerJoin(users, eq(users.id, emailChangeRequests.userId))
		.where(and(usableToken(tokenHash), isNull(users.disabledAt)))
		.limit(1);
	return row ?? null;
}

export type ConfirmEmailChangeResult =
	| { email: string; kind: "ok" }
	| { kind: "email-taken" }
	| { kind: "invalid" };

/**
 * 使用验证链接：写入新邮箱，并删除发到旧邮箱的重置链接和发到新邮箱的邀请。
 */
export function confirmEmailChange(
	tokenHash: string
): Promise<ConfirmEmailChangeResult> {
	return db.transaction(async (tx): Promise<ConfirmEmailChangeResult> => {
		const [request] = await tx
			.delete(emailChangeRequests)
			.where(usableToken(tokenHash))
			.returning();
		if (!request) {
			return { kind: "invalid" };
		}
		const { email, userId } = request;
		const [owner] = await tx
			.select({ id: users.id })
			.from(users)
			.where(and(eq(users.email, email), ne(users.id, userId)));
		if (owner) {
			return { kind: "email-taken" };
		}
		const [user] = await tx
			.update(users)
			.set({ email })
			.where(and(eq(users.id, userId), isNull(users.disabledAt)))
			.returning({ id: users.id });
		if (!user) {
			return { kind: "invalid" };
		}
		await tx
			.delete(passwordResetTokens)
			.where(eq(passwordResetTokens.userId, userId));
		await tx.delete(userInvitations).where(eq(userInvitations.email, email));
		return { email, kind: "ok" };
	});
}
