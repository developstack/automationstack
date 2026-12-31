import {
	getMailSettingsRow,
	saveMailSettings,
} from "@automationstack/db/repositories/mail-settings-repository";
import type {
	MailSecurity,
	MailSettingsRow,
} from "@automationstack/db/schema/mail-settings";
import type { ChangedSettingsField } from "@automationstack/db/schema/settings-change-log";

import { usernameOf } from "../settings/actor";
import {
	type CredentialProblem,
	encryptWithMasterKey,
	isSecretStorageAvailable,
	openSecret,
} from "../settings/secrets";
import {
	checkMailConnection,
	type MailConnection,
	type MailMessage,
	sendMail,
} from "./mailer";
import type { SaveMailSettingsInput } from "./settings-input";

/** 邮件设置页面的数据。不包含密码，只说明密码是否已保存。 */
export interface MailSettingsView {
	credentialProblem: CredentialProblem | null;
	hasPassword: boolean;
	secretStorageAvailable: boolean;
	/** 没有保存过邮件设置时为 null。 */
	settings: {
		fromAddress: string;
		fromName: string | null;
		host: string;
		port: number;
		security: MailSecurity;
		updatedAt: Date;
		updatedByUsername: string | null;
		username: string | null;
	} | null;
}

export async function getMailSettingsView(): Promise<MailSettingsView> {
	const row = await getMailSettingsRow();
	const secretStorageAvailable = isSecretStorageAvailable();
	if (row === null) {
		return {
			credentialProblem: null,
			hasPassword: false,
			secretStorageAvailable,
			settings: null,
		};
	}
	const { problem } = await openSecret(row.passwordCipher);
	return {
		credentialProblem: problem,
		hasPassword: row.passwordCipher !== null,
		secretStorageAvailable,
		settings: {
			fromAddress: row.fromAddress,
			fromName: row.fromName,
			host: row.host,
			port: row.port,
			security: row.security,
			updatedAt: row.updatedAt,
			updatedByUsername: await usernameOf(row.updatedBy),
			username: row.username,
		},
	};
}

function connectionOf(
	settings: Pick<
		MailSettingsRow,
		"fromAddress" | "fromName" | "host" | "port" | "security" | "username"
	>,
	password: string | null
): MailConnection | null {
	const { fromAddress, fromName, host, port, security, username } = settings;
	if (username !== null && password === null) {
		return null;
	}
	return {
		auth:
			username === null || password === null
				? null
				: { pass: password, user: username },
		fromAddress,
		fromName,
		host,
		port,
		security,
	};
}

async function getMailConnection(): Promise<MailConnection | null> {
	const row = await getMailSettingsRow();
	if (row === null) {
		return null;
	}
	const { secret } = await openSecret(row.passwordCipher);
	return connectionOf(row, secret.value);
}

/** 平台现在能否发送邮件：已保存邮件设置，并且密码可以解密。 */
export async function isMailAvailable(): Promise<boolean> {
	return (await getMailConnection()) !== null;
}

export const MAIL_UNAVAILABLE_MESSAGE =
	"平台还不能发送邮件，请管理员先完成邮件设置";

/** 用已保存的邮件设置发送。失败时返回原因。 */
export async function sendPlatformMail(
	message: MailMessage
): Promise<string | null> {
	const connection = await getMailConnection();
	return connection === null
		? MAIL_UNAVAILABLE_MESSAGE
		: await sendMail(connection, message);
}

const PLAIN_FIELDS = [
	"fromAddress",
	"fromName",
	"host",
	"port",
	"security",
	"username",
] as const;

/** 只记录字段名和「已修改 / 已清空」，不记录值。 */
function diffMailSettings(
	current: MailSettingsRow | null,
	input: SaveMailSettingsInput
): ChangedSettingsField[] {
	const changes: ChangedSettingsField[] = PLAIN_FIELDS.filter(
		(field) => (current?.[field] ?? null) !== input[field]
	).map((field) => ({
		change: input[field] === null ? "cleared" : "changed",
		field,
	}));
	if (input.password.kind === "set") {
		changes.push({ change: "changed", field: "password" });
	}
	if (input.password.kind === "clear" && current?.passwordCipher) {
		changes.push({ change: "cleared", field: "password" });
	}
	return changes;
}

export type SaveMailSettingsOutcome =
	| { kind: "invalid"; message: string }
	| { kind: "master-key-missing" }
	| { kind: "ok" };

async function passwordOf(
	update: SaveMailSettingsInput["password"],
	current: MailSettingsRow | null
): Promise<string | null> {
	if (update.kind === "set") {
		return update.value;
	}
	if (update.kind === "clear") {
		return null;
	}
	return (await openSecret(current?.passwordCipher ?? null)).secret.value;
}

/** 保存邮件设置：先连接并登录 SMTP 服务器，成功后加密密码，再写入数据库。 */
export async function saveEffectiveMailSettings(
	input: SaveMailSettingsInput,
	actorId: string
): Promise<SaveMailSettingsOutcome> {
	const current = await getMailSettingsRow();
	const connection = connectionOf(
		input,
		await passwordOf(input.password, current)
	);
	if (connection === null) {
		return { kind: "invalid", message: "填写了用户名时，必须填写密码" };
	}
	let passwordCipher =
		input.password.kind === "keep" ? (current?.passwordCipher ?? null) : null;
	if (input.password.kind === "set") {
		passwordCipher = await encryptWithMasterKey(input.password.value);
		if (passwordCipher === null) {
			return { kind: "master-key-missing" };
		}
	}
	const problem = await checkMailConnection(connection);
	if (problem !== null) {
		return { kind: "invalid", message: problem };
	}
	const { password: _password, ...values } = input;
	await saveMailSettings({
		actorId,
		changedFields: diffMailSettings(current, input),
		values: { ...values, passwordCipher },
	});
	return { kind: "ok" };
}
