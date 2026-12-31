import type { MailSecurity } from "@automationstack/db/schema/mail-settings";
import { createTransport } from "nodemailer";

const TIMEOUT_MS = 10_000;

/** 可以连接的 SMTP 配置。密码是明文，只在服务端内存中使用。 */
export interface MailConnection {
	auth: { pass: string; user: string } | null;
	fromAddress: string;
	fromName: string | null;
	host: string;
	port: number;
	security: MailSecurity;
}

export interface MailMessage {
	html: string;
	subject: string;
	text: string;
	to: string;
}

function transportOf(connection: MailConnection) {
	return createTransport({
		auth: connection.auth ?? undefined,
		connectionTimeout: TIMEOUT_MS,
		greetingTimeout: TIMEOUT_MS,
		host: connection.host,
		ignoreTLS: connection.security === "none",
		port: connection.port,
		requireTLS: connection.security === "starttls",
		secure: connection.security === "tls",
		socketTimeout: TIMEOUT_MS,
	});
}

function reasonOf(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/** 连接并登录 SMTP 服务器，不发送邮件。失败时返回原因。 */
export async function checkMailConnection(
	connection: MailConnection
): Promise<string | null> {
	const transport = transportOf(connection);
	try {
		await transport.verify();
		return null;
	} catch (error) {
		return `不能连接 SMTP 服务器：${reasonOf(error)}`;
	} finally {
		transport.close();
	}
}

/** 发送一封邮件。失败时返回原因。 */
export async function sendMail(
	connection: MailConnection,
	message: MailMessage
): Promise<string | null> {
	const transport = transportOf(connection);
	try {
		await transport.sendMail({
			...message,
			from: {
				address: connection.fromAddress,
				name: connection.fromName ?? "",
			},
		});
		return null;
	} catch (error) {
		return `邮件发送失败：${reasonOf(error)}`;
	} finally {
		transport.close();
	}
}
