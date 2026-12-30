import { z } from "zod";

const BYTES_PER_KIB = 1024;
const MAX_AVATAR_KIB = 256;
export const MAX_AVATAR_BYTES = MAX_AVATAR_KIB * BYTES_PER_KIB;

const BASE64_CHARS_PER_GROUP = 4;
const BASE64_BYTES_PER_GROUP = 3;
const MAX_AVATAR_BASE64_LENGTH =
	Math.ceil(MAX_AVATAR_BYTES / BASE64_BYTES_PER_GROUP) * BASE64_CHARS_PER_GROUP;

export const avatarInputSchema = z.object({
	contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
	/** 图片内容，base64。 */
	data: z.base64().min(1).max(MAX_AVATAR_BASE64_LENGTH),
});

export type AvatarInput = z.infer<typeof avatarInputSchema>;

const WEBP_FORMAT_OFFSET = 8;

/** 文件开头的字节。只相信文件内容，不相信调用方声明的类型。 */
const SIGNATURES: Record<
	AvatarInput["contentType"],
	readonly { bytes: readonly number[]; offset: number }[]
> = {
	"image/jpeg": [{ bytes: [0xff, 0xd8, 0xff], offset: 0 }],
	"image/png": [
		{ bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], offset: 0 },
	],
	"image/webp": [
		{ bytes: [0x52, 0x49, 0x46, 0x46], offset: 0 },
		{ bytes: [0x57, 0x45, 0x42, 0x50], offset: WEBP_FORMAT_OFFSET },
	],
};

/** 图片内容是否与声明的类型一致。 */
export function isAvatarImage({ contentType, data }: AvatarInput): boolean {
	const content = Buffer.from(data, "base64");
	return SIGNATURES[contentType].every(({ bytes, offset }) =>
		bytes.every((byte, index) => content[offset + index] === byte)
	);
}
