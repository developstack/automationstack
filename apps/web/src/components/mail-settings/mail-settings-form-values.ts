import type { MailSettingsView } from "@automationstack/api/mail/settings";
import {
	MAIL_HOST_PATTERN,
	type SaveMailSettingsInput,
} from "@automationstack/api/mail/settings-input";

import { validateEmail } from "@/components/platform-users/platform-user-meta";

export type MailSecurityValue = SaveMailSettingsInput["security"];

export interface MailSettingsFormValues {
	fromAddress: string;
	fromName: string;
	host: string;
	/** 新密码。为空表示保留已保存的密码。 */
	password: string;
	port: string;
	security: MailSecurityValue;
	username: string;
}

export type MailTextField = Exclude<keyof MailSettingsFormValues, "security">;
export type MailSettingsFieldErrors = Record<MailTextField, string | null>;

export const NO_MAIL_SETTINGS_ERRORS: MailSettingsFieldErrors = {
	fromAddress: null,
	fromName: null,
	host: null,
	password: null,
	port: null,
	username: null,
};

export const SECURITY_OPTIONS: readonly {
	label: string;
	value: MailSecurityValue;
}[] = [
	{ label: "SSL/TLS（常用端口 465）", value: "tls" },
	{ label: "STARTTLS（常用端口 587）", value: "starttls" },
	{ label: "不加密（只用于内网）", value: "none" },
];

/** 每种加密方式的常用端口。切换加密方式时填入。 */
export const DEFAULT_PORTS: Record<MailSecurityValue, string> = {
	none: "25",
	starttls: "587",
	tls: "465",
};

export function isMailSecurity(
	value: string | null
): value is MailSecurityValue {
	return SECURITY_OPTIONS.some((option) => option.value === value);
}

const EMPTY_VALUES: MailSettingsFormValues = {
	fromAddress: "",
	fromName: "",
	host: "",
	password: "",
	port: DEFAULT_PORTS.tls,
	security: "tls",
	username: "",
};

export function initialMailSettingsValues(
	view: MailSettingsView
): MailSettingsFormValues {
	const { settings } = view;
	if (settings === null) {
		return EMPTY_VALUES;
	}
	return {
		fromAddress: settings.fromAddress,
		fromName: settings.fromName ?? "",
		host: settings.host,
		password: "",
		port: String(settings.port),
		security: settings.security,
		username: settings.username ?? "",
	};
}

/** 没有用户名时不登录 SMTP 服务器，所以清空已保存的密码。 */
function passwordUpdate(
	values: MailSettingsFormValues
): SaveMailSettingsInput["password"] {
	if (values.username.trim() === "") {
		return { kind: "clear" };
	}
	return values.password === ""
		? { kind: "keep" }
		: { kind: "set", value: values.password };
}

export function toMailSettingsSaveInput(
	values: MailSettingsFormValues
): SaveMailSettingsInput {
	return {
		fromAddress: values.fromAddress.trim(),
		fromName: values.fromName.trim() || null,
		host: values.host.trim(),
		password: passwordUpdate(values),
		port: Number(values.port),
		security: values.security,
		username: values.username.trim() || null,
	};
}

const MAX_PORT = 65_535;

function portError(value: string): string | null {
	const port = Number(value);
	return Number.isInteger(port) && port >= 1 && port <= MAX_PORT
		? null
		: `端口必须是 1 到 ${MAX_PORT} 的整数`;
}

function passwordError(
	values: MailSettingsFormValues,
	view: MailSettingsView
): string | null {
	const hasUsablePassword = view.hasPassword && view.credentialProblem === null;
	return values.username.trim() !== "" &&
		values.password === "" &&
		!hasUsablePassword
		? "填写了用户名时，必须填写密码"
		: null;
}

export function validateMailSettings(
	values: MailSettingsFormValues,
	view: MailSettingsView
): MailSettingsFieldErrors {
	return {
		...NO_MAIL_SETTINGS_ERRORS,
		fromAddress: validateEmail(values.fromAddress),
		host: MAIL_HOST_PATTERN.test(values.host.trim())
			? null
			: "只填写主机名，例如 smtp.example.com",
		password: passwordError(values, view),
		port: portError(values.port),
	};
}

export function hasMailSettingsError(errors: MailSettingsFieldErrors): boolean {
	return Object.values(errors).some((error) => error !== null);
}
