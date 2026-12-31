import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";

import { db } from "../index";
import { passwordResetTokens } from "../schema/password-reset-tokens";
import { type User, users } from "../schema/users";

/**
 * 保存用户的新重置链接，替换旧链接。
 * 旧链接在 cooldownStart 之后创建时不替换，并返回 false：防止连续发送邮件。
 */
export async function savePasswordResetToken(input: {
	cooldownStart: Date;
	createdAt: Date;
	expiresAt: Date;
	tokenHash: string;
	userId: string;
}): Promise<boolean> {
	const { cooldownStart, ...values } = input;
	const rows = await db
		.insert(passwordResetTokens)
		.values(values)
		.onConflictDoUpdate({
			set: {
				createdAt: values.createdAt,
				expiresAt: values.expiresAt,
				tokenHash: values.tokenHash,
			},
			setWhere: lt(passwordResetTokens.createdAt, cooldownStart),
			target: passwordResetTokens.userId,
		})
		.returning({ userId: passwordResetTokens.userId });
	return rows.length > 0;
}

const usableToken = (tokenHash: string) =>
	and(
		eq(passwordResetTokens.tokenHash, tokenHash),
		gt(passwordResetTokens.expiresAt, sql`now()`)
	);

/** 重置链接所属的用户。链接无效、已过期或用户已停用时返回 null。 */
export async function findPasswordResetUser(
	tokenHash: string
): Promise<User | null> {
	const [row] = await db
		.select({ user: users })
		.from(passwordResetTokens)
		.innerJoin(users, eq(users.id, passwordResetTokens.userId))
		.where(and(usableToken(tokenHash), isNull(users.disabledAt)))
		.limit(1);
	return row?.user ?? null;
}

/** 使用重置链接：删除链接，写入新密码，并让以前的会话失效。链接不能使用时返回 null。 */
export function resetPasswordWithToken(input: {
	passwordHash: string;
	tokenHash: string;
}): Promise<User | null> {
	return db.transaction(async (tx) => {
		const [token] = await tx
			.delete(passwordResetTokens)
			.where(usableToken(input.tokenHash))
			.returning({ userId: passwordResetTokens.userId });
		if (!token) {
			return null;
		}
		const [user] = await tx
			.update(users)
			.set({
				mustChangePassword: false,
				passwordHash: input.passwordHash,
				sessionsValidAfter: new Date(),
			})
			.where(and(eq(users.id, token.userId), isNull(users.disabledAt)))
			.returning();
		return user ?? null;
	});
}
