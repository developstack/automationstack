import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { users } from "./users";

/** 忘记密码的重置链接。每个用户最多一个，新链接替换旧链接，使用后删除。 */
export const passwordResetTokens = pgTable("password_reset_tokens", {
	createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
	/** 重置链接中 token 的 SHA-256。数据库不保存 token。 */
	tokenHash: text("token_hash").notNull().unique(),
	userId: uuid("user_id")
		.primaryKey()
		.references(() => users.id, { onDelete: "cascade" }),
});
