const AVATAR_SIZE = 256;
const AVATAR_QUALITY = 0.9;

const UNREADABLE_MESSAGE = "不能读取这张图片，请换一张 PNG、JPEG 或 WebP 图片";

const CONTENT_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export interface AvatarUpload {
	contentType: (typeof CONTENT_TYPES)[number];
	/** base64。 */
	data: string;
}

/** 图片中间最大的正方形。 */
export function centerSquare(width: number, height: number) {
	const size = Math.min(width, height);
	return { size, x: (width - size) / 2, y: (height - size) / 2 };
}

function readBase64(blob: Blob): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onerror = () => reject(new Error(UNREADABLE_MESSAGE));
		reader.onload = () => {
			const [, data = ""] = String(reader.result).split(",");
			resolve(data);
		};
		reader.readAsDataURL(blob);
	});
}

function drawSquare(bitmap: ImageBitmap): Promise<Blob | null> {
	const canvas = document.createElement("canvas");
	canvas.width = AVATAR_SIZE;
	canvas.height = AVATAR_SIZE;
	const { size, x, y } = centerSquare(bitmap.width, bitmap.height);
	canvas
		.getContext("2d")
		?.drawImage(bitmap, x, y, size, size, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
	// 不支持 WebP 编码的浏览器（Safari）返回 PNG。
	return new Promise((resolve) => {
		canvas.toBlob(resolve, "image/webp", AVATAR_QUALITY);
	});
}

/** 把图片裁成正方形并缩小到 256px。重新编码也会删除照片中的位置等信息。 */
export async function toAvatarUpload(file: File): Promise<AvatarUpload> {
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap(file);
	} catch (cause) {
		throw new Error(UNREADABLE_MESSAGE, { cause });
	}
	const blob = await drawSquare(bitmap);
	bitmap.close();
	const contentType = CONTENT_TYPES.find((type) => type === blob?.type);
	if (blob === null || contentType === undefined) {
		throw new Error(UNREADABLE_MESSAGE);
	}
	return { contentType, data: await readBase64(blob) };
}
