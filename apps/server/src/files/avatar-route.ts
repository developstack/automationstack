import { getUserAvatar } from "@automationstack/db/repositories/profile-repository";
import type { Hono } from "hono";
import { z } from "zod";

const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/**
 * 用户头像。地址中的 id 是随机 UUID，每次更换头像都会改变，所以可以长期缓存，也不检查登录：
 * 安全性与用例图片的公开链接（ADR-0003）相同。nginx 把 /api 转发到 server。
 */
export function registerAvatarRoute(app: Hono): void {
	app.get("/api/avatars/:id", async (c) => {
		const id = z.uuid().safeParse(c.req.param("id"));
		const avatar = id.success ? await getUserAvatar(id.data) : null;
		if (avatar === null) {
			return c.text("头像不存在", HTTP_NOT_FOUND);
		}
		return c.body(Buffer.from(avatar.data, "base64"), HTTP_OK, {
			"Cache-Control": `public, max-age=${ONE_YEAR_SECONDS}, immutable`,
			"Content-Security-Policy": "default-src 'none'; sandbox",
			"Content-Type": avatar.contentType,
			"X-Content-Type-Options": "nosniff",
		});
	});
}
