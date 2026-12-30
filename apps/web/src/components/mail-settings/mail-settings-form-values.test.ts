import type { MailSettingsView } from "@automationstack/api/mail/settings";
import { describe, expect, it } from "vitest";

import {
	hasMailSettingsError,
	initialMailSettingsValues,
	type MailSettingsFormValues,
	toMailSettingsSaveInput,
	validateMailSettings,
} from "@/components/mail-settings/mail-settings-form-values";

const EMPTY_VIEW: MailSettingsView = {
	credentialProblem: null,
	hasPassword: false,
	secretStorageAvailable: true,
	settings: null,
};
const SAVED_VIEW: MailSettingsView = { ...EMPTY_VIEW, hasPassword: true };

const values: MailSettingsFormValues = {
	...initialMailSettingsValues(EMPTY_VIEW),
	fromAddress: "noreply@example.com",
	host: "smtp.example.com",
	username: "user",
};

describe("邮件设置的表单", () => {
	it.each<[string, Partial<MailSettingsFormValues>, MailSettingsView, boolean]>(
		[
			["新密码", { password: "p" }, EMPTY_VIEW, false],
			["保留已保存的密码", {}, SAVED_VIEW, false],
			["不登录，没有密码", { username: "" }, EMPTY_VIEW, false],
			["有用户名但没有密码", {}, EMPTY_VIEW, true],
			[
				"已保存的密码不能解密",
				{},
				{ ...SAVED_VIEW, credentialProblem: "undecryptable" },
				true,
			],
			["服务器带协议", { host: "smtp://x", password: "p" }, EMPTY_VIEW, true],
			["端口超出范围", { password: "p", port: "70000" }, EMPTY_VIEW, true],
			["端口为空", { password: "p", port: "" }, EMPTY_VIEW, true],
		]
	)("%s", (_name, overrides, view, invalid) => {
		const errors = validateMailSettings({ ...values, ...overrides }, view);
		expect(hasMailSettingsError(errors)).toBe(invalid);
	});

	it.each([
		[{ password: "p" }, { kind: "set", value: "p" }],
		[{ password: "" }, { kind: "keep" }],
		[{ password: "p", username: " " }, { kind: "clear" }],
	])("密码的更新：%j", (overrides, password) => {
		expect(
			toMailSettingsSaveInput({ ...values, ...overrides }).password
		).toEqual(password);
	});
});
