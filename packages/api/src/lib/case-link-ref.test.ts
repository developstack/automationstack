import { describe, expect, it } from "vitest";

import {
	buildCaseLinkRef,
	caseLinksToText,
	extractCaseLinkIds,
	parseCaseLinkRef,
} from "./case-link-ref";

const A = "aaaaaaaa-1111-4222-8333-444444444444";
const B = "bbbbbbbb-1111-4222-8333-444444444444";

describe("用例链接", () => {
	it("写入后可以读回 id 和名称", () => {
		const ref = buildCaseLinkRef({ caseId: A, label: "登录成功" });
		expect(ref).toBe(`[@登录成功](case:${A})`);
		expect(parseCaseLinkRef(ref)).toEqual({ caseId: A, label: "登录成功" });
	});

	it("名称中的方括号等字符不破坏链接", () => {
		const ref = buildCaseLinkRef({ caseId: A, label: "[支付] a\\b `x` <y" });
		expect(parseCaseLinkRef(ref)).toEqual({
			caseId: A,
			label: "［支付］ a＼b 'x' ＜y",
		});
	});

	it.each([
		"[@x](case:not-a-uuid)",
		`[@x](https://example.com/${A})`,
		`前面 [@x](case:${A})`,
	])("不是用例链接：%s", (text) => {
		expect(parseCaseLinkRef(text)).toBeNull();
	});

	it("列出不重复的 id，并可以转成纯文字", () => {
		const text = `先做 [@登录](case:${A})，再做 [下单](case:${B})，见 [@登录](case:${A})`;
		expect(extractCaseLinkIds(text)).toEqual([A, B]);
		expect(caseLinksToText(text)).toBe("先做 @登录，再做 @下单，见 @登录");
	});
});
