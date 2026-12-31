import { sql } from "drizzle-orm";
import {
	check,
	integer,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";

import { users } from "./users";

/** tls：连接时就加密（常用端口 465）。starttls：连接后升级为加密（常用端口 587）。none：不加密。 */
export const mailSecurityEnum = pgEnum("mail_security", [
	"tls",
	"starttls",
	"none",
]);

export type MailSecurity = (typeof mailSecurityEnum.enumValues)[number];

/** 邮件设置只有一行，id 固定为 1。没有这一行时，平台不能发送邮件。 */
export const MAIL_SETTINGS_ROW_ID = 1;

export const mailSettings = pgTable(
	"mail_settings",
	{
		fromAddress: text("from_address").notNull(),
		fromName: text("from_name"),
		host: text("host").notNull(),
		id: integer("id").primaryKey().default(MAIL_SETTINGS_ROW_ID),
		/** SMTP 密码，用 SECRET_ENCRYPTION_KEY 加密。 */
		passwordCipher: text("password_cipher"),
		port: integer("port").notNull(),
		security: mailSecurityEnum("security").notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		updatedBy: uuid("updated_by").references(() => users.id, {
			onDelete: "set null",
		}),
		/** 为空时不登录 SMTP 服务器。 */
		username: text("username"),
	},
	(table) => [check("mail_settings_single_row", sql`${table.id} = 1`)]
);

export type MailSettingsRow = typeof mailSettings.$inferSelect;
