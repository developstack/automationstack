import { env } from "@automationstack/env/server";

import type { MailMessage } from "./mailer";

const PLATFORM_NAME = "测试用例平台";

const HTML_ENTITIES: Record<string, string> = {
	"'": "&#39;",
	'"': "&quot;",
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
};
const HTML_SPECIAL = /["&'<>]/g;

function escapeHtml(value: string): string {
	return value.replace(HTML_SPECIAL, (char) => HTML_ENTITIES[char] ?? char);
}

/**
 * 前端页面的地址。使用 CORS_ORIGIN，不使用请求的 Host：
 * 否则攻击者可以伪造 Host，让邮件中的链接指向他的网站。
 */
function pageUrl(path: string, token: string): string {
	const url = new URL(path, env.CORS_ORIGIN);
	url.searchParams.set("token", token);
	return url.href;
}

interface MessageContent {
	action?: { label: string; url: string };
	paragraphs: string[];
	subject: string;
	to: string;
}

function buildMessage(content: MessageContent): MailMessage {
	const { action, paragraphs } = content;
	const html = paragraphs.map((line) => `<p>${escapeHtml(line)}</p>`);
	const text = [...paragraphs];
	if (action !== undefined) {
		const url = escapeHtml(action.url);
		html.push(
			`<p><a href="${url}">${escapeHtml(action.label)}</a></p>`,
			`<p>如果不能点击，复制这个地址到浏览器：<br>${url}</p>`
		);
		text.push(`${action.label}：${action.url}`);
	}
	return {
		html: html.join("\n"),
		subject: content.subject,
		text: text.join("\n\n"),
		to: content.to,
	};
}

export function invitationMessage(input: {
	inviter: string;
	to: string;
	token: string;
	validDays: number;
}): MailMessage {
	return buildMessage({
		action: {
			label: "接受邀请",
			url: pageUrl("/accept-invitation", input.token),
		},
		paragraphs: [
			`${input.inviter} 邀请你加入${PLATFORM_NAME}。打开下面的链接，设置用户名和密码。`,
			`链接 ${input.validDays} 天内有效，只能使用一次。如果你不认识邀请人，忽略这封邮件。`,
		],
		subject: `邀请你加入${PLATFORM_NAME}`,
		to: input.to,
	});
}

export function passwordResetMessage(input: {
	to: string;
	token: string;
	username: string;
	validMinutes: number;
}): MailMessage {
	return buildMessage({
		action: {
			label: "重置密码",
			url: pageUrl("/reset-password", input.token),
		},
		paragraphs: [
			`我们收到了重置密码的请求。你的用户名是「${input.username}」。`,
			`链接 ${input.validMinutes} 分钟内有效，只能使用一次。如果不是你本人操作，忽略这封邮件，密码不会改变。`,
		],
		subject: `重置${PLATFORM_NAME}的密码`,
		to: input.to,
	});
}

export function emailVerificationMessage(input: {
	to: string;
	token: string;
	username: string;
	validMinutes: number;
}): MailMessage {
	return buildMessage({
		action: {
			label: "验证邮箱",
			url: pageUrl("/verify-email", input.token),
		},
		paragraphs: [
			`${PLATFORM_NAME}的用户「${input.username}」要使用这个邮箱。打开下面的链接，确认这是你的邮箱。`,
			`链接 ${input.validMinutes} 分钟内有效，只能使用一次。如果不是你本人操作，忽略这封邮件。`,
		],
		subject: `验证你在${PLATFORM_NAME}的邮箱`,
		to: input.to,
	});
}

export function testMessage(to: string): MailMessage {
	return buildMessage({
		paragraphs: [
			`这是${PLATFORM_NAME}的测试邮件。收到它表示邮件设置可以使用。`,
		],
		subject: `${PLATFORM_NAME}的测试邮件`,
		to,
	});
}
