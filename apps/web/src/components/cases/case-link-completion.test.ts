import { CompletionContext } from "@codemirror/autocomplete";
import { EditorState } from "@codemirror/state";
import { describe, expect, it, vi } from "vitest";

import {
	caseLinkKeyword,
	caseLinkSource,
} from "@/components/cases/case-link-completion";

describe("caseLinkKeyword：@ 后面的关键字", () => {
	it.each([
		["@", ""],
		["先执行 @登录", "登录"],
		["参考@登录", "登录"],
		["（@登录-01", "登录-01"],
		["联系 qa@example", null],
		["@登录 然后", null],
		["[@登录](case:x)", null],
		["没有", null],
	])("%s", (text, expected) => {
		expect(caseLinkKeyword(text)).toBe(expected);
	});
});

describe("caseLinkSource", () => {
	const contextOf = (doc: string) =>
		new CompletionContext(EditorState.create({ doc }), doc.length, false);

	it("用关键字搜索，从 @ 开始替换", async () => {
		const search = vi
			.fn()
			.mockResolvedValue([
				{ id: "c1", name: "登录成功", priority: "P1", status: "draft" },
			]);
		const result = await caseLinkSource(search)(contextOf("第一行\n先 @登录"));
		expect(search).toHaveBeenCalledWith("登录");
		expect(result).toMatchObject({
			from: 6,
			options: [{ detail: "草稿 · P1", label: "登录成功" }],
		});
	});

	it("没有 @ 时不搜索；搜索失败时不显示列表", async () => {
		const search = vi.fn().mockRejectedValue(new Error("网络错误"));
		expect(await caseLinkSource(search)(contextOf("登录"))).toBeNull();
		expect(search).not.toHaveBeenCalled();
		expect(await caseLinkSource(search)(contextOf("@登录"))).toBeNull();
	});
});
