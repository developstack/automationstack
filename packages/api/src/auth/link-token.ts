import { toBase64Url } from "./hmac";

const TOKEN_BYTES = 32;
const HEX_RADIX = 16;
const HEX_BYTE_LENGTH = 2;

/** 数据库只保存 token 的 SHA-256。token 有 256 位随机数，所以不需要加盐。 */
export async function hashLinkToken(token: string): Promise<string> {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(token)
	);
	return Array.from(new Uint8Array(digest), (byte) =>
		byte.toString(HEX_RADIX).padStart(HEX_BYTE_LENGTH, "0")
	).join("");
}

/** 邮件链接用的一次性 token。token 只放在邮件中，tokenHash 存入数据库。 */
export async function createLinkToken(): Promise<{
	token: string;
	tokenHash: string;
}> {
	const token = toBase64Url(
		crypto.getRandomValues(new Uint8Array(TOKEN_BYTES))
	);
	return { token, tokenHash: await hashLinkToken(token) };
}
