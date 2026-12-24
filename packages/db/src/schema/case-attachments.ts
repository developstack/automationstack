import {
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";

import { storageBackendEnum } from "./storage-settings";
import { testCases } from "./test-cases";
import { users } from "./users";

export const caseAttachments = pgTable(
	"case_attachments",
	{
		caseId: uuid("case_id")
			.notNull()
			.references(() => testCases.id, { onDelete: "cascade" }),
		contentType: text("content_type").notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		createdBy: uuid("created_by").references(() => users.id, {
			onDelete: "set null",
		}),
		fileName: text("file_name").notNull(),
		id: uuid("id").primaryKey().defaultRandom(),
		sizeBytes: integer("size_bytes").notNull(),
		/**
		 * 文件所在的存储（ADR 0012）。null 表示记录存储方式之前上传的文件：
		 * 读取时先查本地目录，本地没有时查 R2。
		 */
		storageBackend: storageBackendEnum("storage_backend"),
		storageKey: text("storage_key").notNull(),
	},
	(table) => [index("case_attachments_case_id_idx").on(table.caseId)]
);

export type CaseAttachment = typeof caseAttachments.$inferSelect;
export type NewCaseAttachment = typeof caseAttachments.$inferInsert;
