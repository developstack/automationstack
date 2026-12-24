import { sql } from "drizzle-orm";
import {
	check,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";

import { projects } from "./projects";
import { users } from "./users";

/** plain：明文，项目成员直接看到值。masked：隐藏，输入登录密码后才能看到值（ADR 0013）。 */
export const vaultEntryTypeEnum = pgEnum("vault_entry_type", [
	"plain",
	"masked",
]);

export type VaultEntryType = (typeof vaultEntryTypeEnum.enumValues)[number];

/** 项目 Vault 中的一个条目：名称和值。 */
export const vaultEntries = pgTable(
	"vault_entries",
	{
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		description: text("description"),
		id: uuid("id").primaryKey().defaultRandom(),
		name: text("name").notNull(),
		projectId: uuid("project_id")
			.notNull()
			.references(() => projects.id, { onDelete: "cascade" }),
		type: vaultEntryTypeEnum("type").notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date()),
		updatedBy: uuid("updated_by").references(() => users.id, {
			onDelete: "set null",
		}),
		/** 明文条目的值。隐藏条目为空。 */
		value: text("value"),
		/** 隐藏条目的值，用 SECRET_ENCRYPTION_KEY 加密。明文条目为空。 */
		valueCipher: text("value_cipher"),
	},
	(table) => [
		uniqueIndex("vault_entries_project_id_name_uq").on(
			table.projectId,
			table.name
		),
		check(
			"vault_entries_value_matches_type",
			sql`(${table.type} = 'plain') = (${table.value} is not null) and (${table.type} = 'masked') = (${table.valueCipher} is not null)`
		),
	]
);

export type VaultEntry = typeof vaultEntries.$inferSelect;
