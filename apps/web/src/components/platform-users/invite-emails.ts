import { validateEmail } from "@/components/platform-users/platform-user-meta";

/** 一次最多邀请的邮箱数。邮件逐封发送，太多时等待时间过长。 */
export const MAX_INVITE_EMAILS = 100;
const MAX_LISTED_INVALID = 5;

/** 从邮件软件复制的「姓名 <邮箱>」。只保留邮箱。 */
const NAMED_ADDRESS = /[^,;，；\n<>]*<([^<>\s]+)>/g;
const SEPARATORS = /[\s,;，；、]+/;

/** 拆分输入框中的邮箱，改成小写，并去掉重复的邮箱。 */
export function parseInviteEmails(text: string): string[] {
	const emails = text
		.replace(NAMED_ADDRESS, " $1 ")
		.split(SEPARATORS)
		.filter((email) => email !== "")
		.map((email) => email.toLowerCase());
	return [...new Set(emails)];
}

export function validateInviteEmails(emails: readonly string[]): string | null {
	if (emails.length === 0) {
		return "请输入邮箱";
	}
	const invalid = emails.filter((email) => validateEmail(email) !== null);
	if (invalid.length > 0) {
		const listed = invalid.slice(0, MAX_LISTED_INVALID).join("、");
		const more =
			invalid.length > MAX_LISTED_INVALID ? ` 等 ${invalid.length} 个` : "";
		return `邮箱格式不正确：${listed}${more}`;
	}
	if (emails.length > MAX_INVITE_EMAILS) {
		return `一次最多邀请 ${MAX_INVITE_EMAILS} 个邮箱，现在有 ${emails.length} 个`;
	}
	return null;
}
