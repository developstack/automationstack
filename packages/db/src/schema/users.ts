import {
	boolean,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";

/**
 * 平台角色：admin 是管理员，tester 是测试，developer 是开发（ADR 0017）。测试和开发的权限相同。
 * 只有管理员能创建项目、管理用户和项目成员。
 */
export const userRoleEnum = pgEnum("user_role", [
	"admin",
	"tester",
	"developer",
]);

export type UserRole = (typeof userRoleEnum.enumValues)[number];

export const users = pgTable("users", {
	/** 当前头像（user_avatars.id）。为 null 时，按用户名显示默认头像。 */
	avatarId: uuid("avatar_id"),
	createdAt: timestamp("created_at", { withTimezone: true })
		.notNull()
		.defaultNow(),
	disabledAt: timestamp("disabled_at", { withTimezone: true }),
	/** 邮箱，总是小写。忘记密码的邮件发到这里。以前的账号没有邮箱，登录后必须补充（ADR 0016）。 */
	email: text("email").unique(),
	/** 以前 Casdoor 账号的 id。现在不再使用，删除这一列之前必须得到确认（ADR 0008）。 */
	externalId: text("external_id").unique(),
	id: uuid("id").primaryKey().defaultRandom(),
	mustChangePassword: boolean("must_change_password").notNull().default(false),
	passwordHash: text("password_hash"),
	role: userRoleEnum("role").notNull().default("tester"),
	/** 在这个时间之前签发的会话无效。用户通过邮件重置密码时写入。 */
	sessionsValidAfter: timestamp("sessions_valid_after", { withTimezone: true }),
	updatedAt: timestamp("updated_at", { withTimezone: true })
		.notNull()
		.defaultNow()
		.$onUpdate(() => new Date()),
	username: text("username").notNull().unique(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export interface PublicUser {
	avatarId: string | null;
	createdAt: Date;
	disabledAt: Date | null;
	email: string | null;
	/** 账号是否设置了本地密码。以前的 Casdoor 账号没有密码，重置密码后才能登录。 */
	hasPassword: boolean;
	id: string;
	mustChangePassword: boolean;
	role: UserRole;
	username: string;
}

export function toPublicUser(user: User): PublicUser {
	return {
		avatarId: user.avatarId,
		createdAt: user.createdAt,
		disabledAt: user.disabledAt,
		email: user.email,
		hasPassword: user.passwordHash !== null,
		id: user.id,
		mustChangePassword: user.mustChangePassword,
		role: user.role,
		username: user.username,
	};
}
