import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { hashLinkToken } from "../auth/link-token";
import { resetLoginRateLimitState } from "../lib/login-rate-limit";
import { callContext, testUser } from "../test-fixtures";
import { passwordResetRouter } from "./password-reset";

const mocks = vi.hoisted(() => ({
	findPasswordResetUser: vi.fn(),
	getUserByEmail: vi.fn(),
	isMailAvailable: vi.fn(),
	resetPasswordWithToken: vi.fn(),
	savePasswordResetToken: vi.fn(),
	sendPlatformMail: vi.fn(),
}));

vi.mock("@automationstack/env/server", () => ({
	env: { CORS_ORIGIN: "https://test.example.com" },
}));
vi.mock("@automationstack/db/repositories/password-reset-repository", () => ({
	findPasswordResetUser: mocks.findPasswordResetUser,
	resetPasswordWithToken: mocks.resetPasswordWithToken,
	savePasswordResetToken: mocks.savePasswordResetToken,
}));
vi.mock("@automationstack/db/repositories/users-repository", () => ({
	getUserByEmail: mocks.getUserByEmail,
}));
vi.mock("@automationstack/db/repositories/project-members-repository", () => ({
	isProjectMember: vi.fn(),
}));
vi.mock("../mail/settings", () => ({
	isMailAvailable: mocks.isMailAvailable,
	sendPlatformMail: mocks.sendPlatformMail,
}));

const EMAIL = "alice@example.com";
const user = testUser({ email: EMAIL, username: "alice" });
const context = callContext(null);
const LINK_TOKEN = /token=([\w-]+)/;

const request = (email = EMAIL) =>
	call(passwordResetRouter.request, { email }, { context });

beforeEach(() => {
	vi.resetAllMocks();
	resetLoginRateLimitState();
	mocks.isMailAvailable.mockResolvedValue(true);
	mocks.getUserByEmail.mockResolvedValue(user);
	mocks.savePasswordResetToken.mockResolvedValue(true);
	mocks.sendPlatformMail.mockResolvedValue(null);
});

describe("passwordReset.request", () => {
	it("发送的链接中是 token，数据库只保存它的哈希", async () => {
		await expect(request(" Alice@Example.com ")).resolves.toEqual({ ok: true });
		await vi.waitFor(() =>
			expect(mocks.sendPlatformMail).toHaveBeenCalledOnce()
		);
		expect(mocks.getUserByEmail).toHaveBeenCalledWith(EMAIL);
		const token = LINK_TOKEN.exec(
			mocks.sendPlatformMail.mock.calls[0]?.[0].text
		)?.[1];
		expect(mocks.savePasswordResetToken).toHaveBeenCalledWith(
			expect.objectContaining({ tokenHash: await hashLinkToken(token ?? "") })
		);
	});

	it.each([
		["没有账号", null],
		["账号已停用", testUser({ disabledAt: new Date(), email: EMAIL })],
	])("%s：返回相同的结果，不发送邮件", async (_name, found) => {
		mocks.getUserByEmail.mockResolvedValue(found);
		await expect(request()).resolves.toEqual({ ok: true });
		expect(mocks.savePasswordResetToken).not.toHaveBeenCalled();
	});

	it("冷却时间内不再发送", async () => {
		mocks.savePasswordResetToken.mockResolvedValue(false);
		await request();
		await vi.waitFor(() =>
			expect(mocks.savePasswordResetToken).toHaveBeenCalledOnce()
		);
		expect(mocks.sendPlatformMail).not.toHaveBeenCalled();
	});

	it("没有邮件设置：无论邮箱有没有账号都提示联系管理员", async () => {
		mocks.isMailAvailable.mockResolvedValue(false);
		await expect(request()).rejects.toMatchObject({
			code: "PRECONDITION_FAILED",
		});
		expect(mocks.getUserByEmail).not.toHaveBeenCalled();
	});
});

describe("passwordReset.reset", () => {
	const reset = () =>
		call(
			passwordResetRouter.reset,
			{ password: "password-1", token: "t" },
			{ context }
		);

	it("链接无效：不计算密码哈希，不写数据库", async () => {
		mocks.findPasswordResetUser.mockResolvedValue(null);
		await expect(reset()).rejects.toMatchObject({ code: "BAD_REQUEST" });
		expect(mocks.resetPasswordWithToken).not.toHaveBeenCalled();
	});

	it("链接有效：写入新密码", async () => {
		mocks.findPasswordResetUser.mockResolvedValue(user);
		mocks.resetPasswordWithToken.mockResolvedValue(user);
		await expect(reset()).resolves.toEqual({ username: "alice" });
		expect(mocks.resetPasswordWithToken).toHaveBeenCalledWith({
			passwordHash: expect.stringContaining("pbkdf2_sha256"),
			tokenHash: await hashLinkToken("t"),
		});
	});
});
