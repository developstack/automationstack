import type { MailSettingsRow } from "@automationstack/db/schema/mail-settings";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	getMailSettingsView,
	isMailAvailable,
	saveEffectiveMailSettings,
} from "./settings";
import type { SaveMailSettingsInput } from "./settings-input";

const mocks = vi.hoisted(() => ({
	checkMailConnection: vi.fn(),
	env: { SECRET_ENCRYPTION_KEY: undefined as string | undefined },
	getMailSettingsRow: vi.fn(),
	saveMailSettings: vi.fn(),
}));

vi.mock("@automationstack/env/server", () => ({ env: mocks.env }));
vi.mock("@automationstack/db/repositories/mail-settings-repository", () => ({
	getMailSettingsRow: mocks.getMailSettingsRow,
	saveMailSettings: mocks.saveMailSettings,
}));
vi.mock("@automationstack/db/repositories/users-repository", () => ({
	getUserById: vi.fn(() => Promise.resolve(null)),
}));
vi.mock("./mailer", () => ({
	checkMailConnection: mocks.checkMailConnection,
	sendMail: vi.fn(),
}));

const PASSWORD = "smtp-secret";
const KEY = btoa("k".repeat(32));

const input: SaveMailSettingsInput = {
	fromAddress: "noreply@example.com",
	fromName: null,
	host: "smtp.example.com",
	password: { kind: "set", value: PASSWORD },
	port: 465,
	security: "tls",
	username: "user",
};

const save = (overrides: Partial<SaveMailSettingsInput> = {}) =>
	saveEffectiveMailSettings({ ...input, ...overrides }, "actor");

/** 保存一次，并把写入的值当作数据库中的行。 */
async function storeRow(): Promise<void> {
	await save();
	const row: MailSettingsRow = {
		...mocks.saveMailSettings.mock.calls[0]?.[0].values,
		id: 1,
		updatedAt: new Date(),
		updatedBy: null,
	};
	mocks.getMailSettingsRow.mockResolvedValue(row);
	mocks.saveMailSettings.mockClear();
	mocks.checkMailConnection.mockClear();
}

function dropMasterKey(): void {
	mocks.env.SECRET_ENCRYPTION_KEY = undefined;
}

beforeEach(() => {
	vi.clearAllMocks();
	mocks.env.SECRET_ENCRYPTION_KEY = KEY;
	mocks.checkMailConnection.mockResolvedValue(null);
	mocks.getMailSettingsRow.mockResolvedValue(null);
});

describe("邮件设置", () => {
	it("没有保存过时，平台不能发送邮件", async () => {
		expect(await isMailAvailable()).toBe(false);
	});

	it("密码加密保存；修改记录和页面数据中没有密码", async () => {
		await storeRow();
		expect(await isMailAvailable()).toBe(true);
		const view = await getMailSettingsView();
		expect(view.hasPassword).toBe(true);
		expect(JSON.stringify(view)).not.toContain(PASSWORD);
		expect(JSON.stringify(await mocks.getMailSettingsRow())).not.toContain(
			PASSWORD
		);
	});

	it("保留密码时，用已保存的密码测试连接，并且密文不变", async () => {
		await storeRow();
		const { passwordCipher } = await mocks.getMailSettingsRow();
		await save({ password: { kind: "keep" }, port: 587 });
		expect(mocks.checkMailConnection).toHaveBeenCalledWith(
			expect.objectContaining({ auth: { pass: PASSWORD, user: "user" } })
		);
		expect(mocks.saveMailSettings).toHaveBeenCalledWith(
			expect.objectContaining({
				changedFields: [{ change: "changed", field: "port" }],
				values: expect.objectContaining({ passwordCipher }),
			})
		);
	});

	it("主密钥丢失后不能发送邮件，页面说明原因", async () => {
		await storeRow();
		mocks.env.SECRET_ENCRYPTION_KEY = undefined;
		expect(await isMailAvailable()).toBe(false);
		expect((await getMailSettingsView()).credentialProblem).toBe(
			"master-key-missing"
		);
	});

	it.each([
		[
			"连接失败",
			() => mocks.checkMailConnection.mockResolvedValue("拒绝"),
			{},
			"invalid",
		],
		[
			"有用户名但没有密码",
			() => undefined,
			{ password: { kind: "keep" } },
			"invalid",
		],
		["没有主密钥", dropMasterKey, {}, "master-key-missing"],
	] as [string, () => void, Partial<SaveMailSettingsInput>, string][])(
		"%s：不保存",
		async (_name, arrange, overrides, kind) => {
			arrange();
			expect((await save(overrides)).kind).toBe(kind);
			expect(mocks.saveMailSettings).not.toHaveBeenCalled();
		}
	);
});
