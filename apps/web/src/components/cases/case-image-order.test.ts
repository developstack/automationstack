import { describe, expect, it } from "vitest";

import {
	listCaseImageIds,
	moveCaseImage,
} from "@/components/cases/case-image-order";

const id = (letter: string) =>
	`${letter.repeat(8)}-1111-4222-8333-444444444444`;
const [A, B, C] = ["a", "b", "c"].map(id) as [string, string, string];
const ref = (imageId: string) => `![](attachment:${imageId})`;
const TEXT = `开头\n${ref(A)}\n中间 ${ref(B)}\n${ref(C)}\n结尾`;

function apply(text: string, from: string, over: string): string {
	const change = moveCaseImage(text, from, over);
	return change === null ? text : text.replace(change.from, change.to);
}

describe("moveCaseImage：正文中图片的顺序", () => {
	it.each([
		["第一张移到最后", A, C, [B, C, A]],
		["最后一张移到最前", C, A, [C, A, B]],
		["相邻的两张交换", B, C, [A, C, B]],
	])("%s，文字不动", (_name, from, over, order) => {
		const [first, second, third] = order as [string, string, string];
		expect(apply(TEXT, from, over)).toBe(
			`开头\n${ref(first)}\n中间 ${ref(second)}\n${ref(third)}\n结尾`
		);
	});

	it("上传中的占位保留在文字中", () => {
		const uploading = `![](uploading:${B})`;
		expect(apply(`${ref(A)}${uploading}${ref(C)}`, C, A)).toBe(
			`${ref(C)}${ref(A)}${uploading}`
		);
	});

	it("图片不在文字中或位置不变：不修改", () => {
		expect(moveCaseImage(TEXT, A, A)).toBeNull();
		expect(moveCaseImage(ref(A), A, B)).toBeNull();
	});

	it("按出现顺序列出图片", () => {
		expect(listCaseImageIds(TEXT)).toEqual([A, B, C]);
	});
});
