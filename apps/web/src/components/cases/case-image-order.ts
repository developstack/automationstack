import { moveItem } from "@/components/media/media-order";

/** 正文中的图片：已保存的图片（attachment:）和上传中的占位（uploading:）。 */
const CASE_IMAGE_REF_PATTERN =
	/!\[\]\((?:attachment|uploading):([0-9a-fA-F-]{36})\)/g;

export function listCaseImageIds(text: string): string[] {
	return [...text.matchAll(CASE_IMAGE_REF_PATTERN)].map(([, id]) => id ?? "");
}

export interface TextReplacement {
	from: string;
	to: string;
}

/**
 * 把正文中的图片 id 移到图片 overId 的位置。只交换图片引用，图片之间的文字不动。
 * 返回要替换的一段文字：从第一个改变的图片到最后一个改变的图片。没有改变时返回 null。
 */
export function moveCaseImage(
	text: string,
	id: string,
	overId: string
): TextReplacement | null {
	const matches = [...text.matchAll(CASE_IMAGE_REF_PATTERN)];
	const refs = matches.map(([ref]) => ref);
	const refOf = (target: string) =>
		matches.find(([, matched]) => matched === target)?.[0] ?? "";
	const moved = moveItem(refs, refOf(id), refOf(overId));
	const changed = matches.filter((_, index) => moved[index] !== refs[index]);
	const [first] = changed;
	const last = changed.at(-1);
	if (first === undefined || last === undefined) {
		return null;
	}
	const from = text.slice(first.index, last.index + last[0].length);
	let next = refs.indexOf(first[0]);
	const to = from.replace(CASE_IMAGE_REF_PATTERN, (ref) => {
		const replacement = moved[next] ?? ref;
		next += 1;
		return replacement;
	});
	return { from, to };
}
