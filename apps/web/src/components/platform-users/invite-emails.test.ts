import { describe, expect, it } from "vitest";

import {
	MAX_INVITE_EMAILS,
	parseInviteEmails,
	validateInviteEmails,
} from "./invite-emails";

describe("parseInviteEmails", () => {
	it.each([
		["空白", " \n ", []],
		[
			"各种分隔符",
			"a@x.com, b@x.com;c@x.com，d@x.com；e@x.com、f@x.com\tg@x.com\r\nh@x.com",
			["a", "b", "c", "d", "e", "f", "g", "h"].map((name) => `${name}@x.com`),
		],
		["重复的邮箱，不区分大小写", "A@x.com\na@X.com", ["a@x.com"]],
		[
			"从邮件软件复制的姓名和邮箱",
			"张 三 <zhang@x.com>; Li Si <li@x.com>\n<w@x.com>",
			["zhang@x.com", "li@x.com", "w@x.com"],
		],
	])("%s", (_name, text, emails) => {
		expect(parseInviteEmails(text)).toEqual(emails);
	});
});

describe("validateInviteEmails", () => {
	const many = (count: number, suffix: string) =>
		Array.from({ length: count }, (_, index) => `u${index}${suffix}`);

	it.each([
		["没有邮箱", [], "请输入邮箱"],
		["列出格式错误的邮箱", ["a@x.com", "bob"], "邮箱格式不正确：bob"],
		[
			"错误很多时只列出前 5 个",
			many(6, ""),
			"邮箱格式不正确：u0、u1、u2、u3、u4 等 6 个",
		],
		[
			"超过数量上限",
			many(MAX_INVITE_EMAILS + 1, "@x.com"),
			"一次最多邀请 100 个邮箱，现在有 101 个",
		],
		["刚好达到上限", many(MAX_INVITE_EMAILS, "@x.com"), null],
	])("%s", (_name, emails, message) => {
		expect(validateInviteEmails(emails)).toBe(message);
	});
});
