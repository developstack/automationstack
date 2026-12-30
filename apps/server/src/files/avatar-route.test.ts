import { Hono } from "hono";
import { expect, it, vi } from "vitest";

import { registerAvatarRoute } from "./avatar-route";

const mocks = vi.hoisted(() => ({ getUserAvatar: vi.fn() }));

vi.mock("@automationstack/db/repositories/profile-repository", () => ({
	getUserAvatar: mocks.getUserAvatar,
}));

const AVATAR_ID = "00000000-0000-4000-8000-0000000000a1";
const app = new Hono();
registerAvatarRoute(app);

it("返回图片，可以长期缓存，浏览器不执行其中的内容", async () => {
	mocks.getUserAvatar.mockResolvedValue({
		contentType: "image/png",
		data: Buffer.from("png-bytes").toString("base64"),
	});
	const response = await app.request(`/api/avatars/${AVATAR_ID}`);
	expect(response.status).toBe(200);
	expect(await response.text()).toBe("png-bytes");
	expect(Object.fromEntries(response.headers)).toMatchObject({
		"cache-control": "public, max-age=31536000, immutable",
		"content-security-policy": "default-src 'none'; sandbox",
		"content-type": "image/png",
		"x-content-type-options": "nosniff",
	});
});

it.each([
	["头像不存在", AVATAR_ID],
	["id 不是 UUID", "nope"],
])("%s：404", async (_name, id) => {
	mocks.getUserAvatar.mockResolvedValue(null);
	const response = await app.request(`/api/avatars/${id}`);
	expect(response.status).toBe(404);
});
