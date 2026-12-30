import { env } from "@automationstack/env/web";

const TRAILING_SLASHES = /\/+$/;

/** 上传的头像的地址。avatarId 每次更换都会改变，所以浏览器可以长期缓存。 */
export function avatarUrl(avatarId: string): string {
	const origin = env.VITE_SERVER_URL.trim().replace(TRAILING_SLASHES, "");
	return `${origin}/api/avatars/${avatarId}`;
}
