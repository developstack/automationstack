import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { userRoleEnum, users } from "./users";

/** 等待接受的邀请。用户接受邀请或管理员撤销邀请时，删除这一行。每个邮箱最多一个邀请。 */
export const userInvitations = pgTable("user_invitations", {
	createdAt: timestamp("created_at", { withTimezone: true })
		.notNull()
		.defaultNow(),
	/** 总是小写。 */
	email: text("email").notNull().unique(),
	expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
	id: uuid("id").primaryKey().defaultRandom(),
	invitedBy: uuid("invited_by").references(() => users.id, {
		onDelete: "set null",
	}),
	role: userRoleEnum("role").notNull(),
	/** 邀请链接中 token 的 SHA-256。数据库不保存 token。 */
	tokenHash: text("token_hash").notNull().unique(),
});

export type UserInvitation = typeof userInvitations.$inferSelect;
