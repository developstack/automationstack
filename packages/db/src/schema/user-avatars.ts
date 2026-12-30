import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { users } from "./users";

/**
 * 用户上传的头像，每个用户最多一个。图片很小（浏览器先缩小到 256px），所以直接存入数据库，
 * 不依赖对象存储的设置（ADR 0016）。更换头像时换成新的 id，所以图片地址可以长期缓存。
 */
export const userAvatars = pgTable("user_avatars", {
	contentType: text("content_type").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true })
		.notNull()
		.defaultNow(),
	/** 图片内容，base64。 */
	data: text("data").notNull(),
	id: uuid("id").primaryKey().defaultRandom(),
	userId: uuid("user_id")
		.notNull()
		.unique()
		.references(() => users.id, { onDelete: "cascade" }),
});
