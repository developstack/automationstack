import { createServer, type Server } from "node:net";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { checkMailConnection, type MailConnection, sendMail } from "./mailer";
import { invitationMessage } from "./messages";

vi.mock("@automationstack/env/server", () => ({
	env: { CORS_ORIGIN: "https://test.example.com" },
}));

/** 最小的 SMTP 服务器：接受任何邮件，并保存收到的内容。 */
const received: string[] = [];
let server: Server;
let connection: MailConnection;

const REPLIES: [RegExp, string][] = [
	[/^(EHLO|HELO)/i, "250 localhost"],
	[/^(MAIL|RCPT|RSET)/i, "250 ok"],
	[/^DATA/i, "354 go"],
	[/^QUIT/i, "221 bye"],
];

beforeAll(async () => {
	server = createServer((socket) => {
		let body: string | null = null;
		socket.on("error", () => undefined);
		socket.write("220 localhost\r\n");
		socket.on("data", (chunk) => {
			const text = chunk.toString();
			if (body !== null) {
				body += text;
				if (body.endsWith("\r\n.\r\n")) {
					received.push(body);
					body = null;
					socket.write("250 queued\r\n");
				}
				return;
			}
			const reply = REPLIES.find(([pattern]) => pattern.test(text));
			body = text.toUpperCase().startsWith("DATA") ? "" : null;
			socket.write(`${reply?.[1] ?? "500 unknown"}\r\n`);
		});
	});
	await new Promise<void>((resolve) => {
		server.listen(0, "127.0.0.1", resolve);
	});
	const address = server.address();
	connection = {
		auth: null,
		fromAddress: "noreply@example.com",
		fromName: "测试用例平台",
		host: "127.0.0.1",
		port: typeof address === "object" && address !== null ? address.port : 0,
		security: "none",
	};
});

afterAll(() => {
	server.close();
});

const message = invitationMessage({
	inviter: "<b>alice</b>",
	to: "bob@example.com",
	token: "a-b_c",
	validDays: 7,
});

it("邀请邮件的链接指向前端地址，并转义邀请人的名称", () => {
	expect(message.text).toContain(
		"https://test.example.com/accept-invitation?token=a-b_c"
	);
	expect(message.html).toContain("&lt;b&gt;alice&lt;/b&gt;");
	expect(message.html).not.toContain("<b>alice");
});

it("可以连接 SMTP 服务器并发送邮件", async () => {
	expect(await checkMailConnection(connection)).toBeNull();
	expect(await sendMail(connection, message)).toBeNull();
	expect(received).toHaveLength(1);
	expect(received[0]).toContain("To: bob@example.com");
	expect(received[0]).toContain("noreply@example.com");
});

it("服务器不支持加密时，STARTTLS 不会改用明文发送", async () => {
	const problem = await sendMail(
		{ ...connection, security: "starttls" },
		message
	);
	expect(problem).toContain("邮件发送失败");
	expect(received).toHaveLength(1);
});
