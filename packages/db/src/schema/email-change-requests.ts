import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { users } from "./users";

/** 等待验证的新邮箱。每个用户最多一个，新的替换旧的，验证后删除。 */
export const emailChangeRequests = pgTable("email_change_requests", {
	createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
	/** 总是小写。 */
	email: text("email").notNull(),
	expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
	/** 验证链接中 token 的 SHA-256。数据库不保存 token。 */
	tokenHash: text("token_hash").notNull().unique(),
	userId: uuid("user_id")
		.primaryKey()
		.references(() => users.id, { onDelete: "cascade" }),
});
