import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { users } from "./users";

export const projects = pgTable("projects", {
	createdAt: timestamp("created_at", { withTimezone: true })
		.notNull()
		.defaultNow(),
	/** 创建人。用命令行导入的项目没有创建人。 */
	createdBy: uuid("created_by").references(() => users.id, {
		onDelete: "set null",
	}),
	description: text("description"),
	id: uuid("id").primaryKey().defaultRandom(),
	name: text("name").notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true })
		.notNull()
		.defaultNow()
		.$onUpdate(() => new Date()),
});

export type Project = typeof projects.$inferSelect;
