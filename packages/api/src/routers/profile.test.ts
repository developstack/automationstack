import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_AVATAR_BYTES } from "../auth/avatar-image";
import { hashLinkToken } from "../auth/link-token";
import { resetLoginRateLimitState } from "../lib/login-rate-limit";
import type { MailMessage } from "../mail/mailer";
import { callContext, testUser } from "../test-fixtures";
import { profileRouter } from "./profile";

const profileDb = vi.hoisted(() => ({
	confirmEmailChange: vi.fn(),
	deleteEmailChangeRequest: vi.fn(),
	deleteUserAvatar: vi.fn(),
	findEmailChangeRequest: vi.fn(),
	saveEmailChangeRequest: vi.fn(),
	saveUserAvatar: vi.fn(),
	updateUsername: vi.fn(),
}));
const mocks = vi.hoisted(() => ({
	getUserByEmail: vi.fn(),
	isMailAvailable: vi.fn(),
	sendPlatformMail: vi.fn(),
}));

vi.mock("@automationstack/db/repositories/profile-repository", () => profileDb);
vi.mock("@automationstack/db/repositories/users-repository", () => ({
	getUserByEmail: mocks.getUserByEmail,
}));
vi.mock("@automationstack/db/repositories/project-members-repository", () => ({
	isProjectMember: vi.fn(),
}));
vi.mock("@automationstack/db/password", () => ({
	MAX_PASSWORD_LENGTH: 128,
	MIN_PASSWORD_LENGTH: 8,
	verifyPassword: (password: string, stored: string) =>
		Promise.resolve(stored === `hash:${password}`),
}));
vi.mock("@automationstack/env/server", () => ({
	env: { CORS_ORIGIN: "https://web.test" },
}));
vi.mock("../mail/settings", () => ({
	isMailAvailable: mocks.isMailAvailable,
	MAIL_UNAVAILABLE_MESSAGE: "不能发送邮件",
	sendPlatformMail: mocks.sendPlatformMail,
}));

const user = testUser({ passwordHash: "hash:right-password" });
const context = callContext(user);
const VERIFY_LINK = /https:\/\/web\.test\/verify-email\?token=([\w-]+)/;

beforeEach(() => {
	vi.resetAllMocks();
	resetLoginRateLimitState();
	mocks.getUserByEmail.mockResolvedValue(null);
	mocks.isMailAvailable.mockResolvedValue(true);
	mocks.sendPlatformMail.mockResolvedValue(null);
	profileDb.saveEmailChangeRequest.mockResolvedValue(true);
});

describe("profile.requestEmailChange", () => {
	const request = (currentPassword = "right-password", current = context) =>
		call(
			profileRouter.requestEmailChange,
			{ currentPassword, email: "New@Example.com" },
			{ context: current, path: ["profile", "requestEmailChange"] }
		);

	it("把链接发到新邮箱，数据库只保存 token 的哈希", async () => {
		await expect(request()).resolves.toEqual({ email: "new@example.com" });
		const [message] = mocks.sendPlatformMail.mock.calls[0] as [MailMessage];
		expect(message.to).toBe("new@example.com");
		const token = VERIFY_LINK.exec(message.text)?.[1] ?? "";
		expect(profileDb.saveEmailChangeRequest).toHaveBeenCalledWith(
			expect.objectContaining({
				email: "new@example.com",
				tokenHash: await hashLinkToken(token),
				userId: user.id,
			})
		);
	});

	it.each([
		["当前密码错误", "BAD_REQUEST", () => request("wrong-password")],
		[
			"新邮箱与当前邮箱相同",
			"BAD_REQUEST",
			() =>
				request(undefined, callContext({ ...user, email: "new@example.com" })),
		],
		[
			"平台不能发送邮件",
			"PRECONDITION_FAILED",
			() => {
				mocks.isMailAvailable.mockResolvedValue(false);
				return request();
			},
		],
		[
			"邮箱属于其他账号",
			"CONFLICT",
			() => {
				mocks.getUserByEmail.mockResolvedValue(testUser({ id: "other" }));
				return request();
			},
		],
		[
			"刚刚发送过",
			"TOO_MANY_REQUESTS",
			() => {
				profileDb.saveEmailChangeRequest.mockResolvedValue(false);
				return request();
			},
		],
	])("%s：%s，不发送邮件", async (_name, code, act) => {
		await expect(act()).rejects.toMatchObject({ code });
		expect(mocks.sendPlatformMail).not.toHaveBeenCalled();
	});

	it("连续输错密码会限流", async () => {
		const BACKOFF_AFTER_FAILURES = 5;
		for (let index = 0; index < BACKOFF_AFTER_FAILURES; index += 1) {
			// biome-ignore lint/performance/noAwaitInLoops: 限流按失败顺序计数，必须逐次执行
			await expect(request("wrong-password")).rejects.toThrow();
		}
		await expect(request()).rejects.toMatchObject({
			code: "TOO_MANY_REQUESTS",
		});
	});

	it("邮件没有发出：说明原因，并删除请求，用户可以马上重试", async () => {
		mocks.sendPlatformMail.mockResolvedValue("SMTP 拒绝");
		await expect(request()).rejects.toMatchObject({
			code: "BAD_REQUEST",
			message: "SMTP 拒绝",
		});
		expect(profileDb.deleteEmailChangeRequest).toHaveBeenCalledTimes(1);
	});
});

describe("profile.confirmEmail 和 previewEmail：不需要登录", () => {
	const options = { context: callContext(null) };

	it("预览返回邮箱和用户名", async () => {
		const found = { email: "new@example.com", username: "admin" };
		profileDb.findEmailChangeRequest.mockResolvedValue(found);
		await expect(
			call(profileRouter.previewEmail, { token: "t" }, options)
		).resolves.toEqual(found);
	});

	it("确认后返回新邮箱", async () => {
		profileDb.confirmEmailChange.mockResolvedValue({
			email: "new@example.com",
			kind: "ok",
		});
		await expect(
			call(profileRouter.confirmEmail, { token: "t" }, options)
		).resolves.toEqual({ email: "new@example.com" });
		expect(profileDb.confirmEmailChange).toHaveBeenCalledWith(
			await hashLinkToken("t")
		);
	});

	it.each([
		["invalid", "BAD_REQUEST"],
		["email-taken", "CONFLICT"],
	])("%s：%s", async (kind, code) => {
		profileDb.confirmEmailChange.mockResolvedValue({ kind });
		await expect(
			call(profileRouter.confirmEmail, { token: "t" }, options)
		).rejects.toMatchObject({ code });
	});
});

describe("profile 的头像", () => {
	const base64 = (bytes: number[], length = 12) =>
		Buffer.concat([Buffer.from(bytes), Buffer.alloc(length)]).toString(
			"base64"
		);
	const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
	const WEBP = [...Buffer.from("RIFF0000WEBP")];
	const setAvatar = (contentType: "image/png" | "image/webp", data: string) =>
		call(profileRouter.setAvatar, { contentType, data }, { context });

	it.each([
		["image/png", PNG],
		["image/webp", WEBP],
	] as const)("保存 %s", async (contentType, bytes) => {
		profileDb.saveUserAvatar.mockResolvedValue("a1");
		const data = base64([...bytes]);
		await expect(setAvatar(contentType, data)).resolves.toEqual({
			avatarId: "a1",
		});
		expect(profileDb.saveUserAvatar).toHaveBeenCalledWith({
			contentType,
			data,
			userId: user.id,
		});
	});

	it.each([
		["内容与类型不一致", base64(WEBP)],
		["不是图片", base64([...Buffer.from("<script>")])],
		["超过大小上限", base64(PNG, MAX_AVATAR_BYTES)],
	])("%s：BAD_REQUEST，不写数据库", async (_name, data) => {
		await expect(setAvatar("image/png", data)).rejects.toMatchObject({
			code: "BAD_REQUEST",
		});
		expect(profileDb.saveUserAvatar).not.toHaveBeenCalled();
	});

	it("恢复默认头像", async () => {
		await call(profileRouter.removeAvatar, undefined, { context });
		expect(profileDb.deleteUserAvatar).toHaveBeenCalledWith(user.id);
	});
});

describe("profile.setUsername", () => {
	const setUsername = () =>
		call(profileRouter.setUsername, { username: " alice " }, { context });

	it("只修改自己的用户名", async () => {
		profileDb.updateUsername.mockResolvedValue({
			kind: "ok",
			user: { ...user, username: "alice" },
		});
		await expect(setUsername()).resolves.toEqual({ username: "alice" });
		expect(profileDb.updateUsername).toHaveBeenCalledWith(user.id, "alice");
	});

	it("用户名已被占用：CONFLICT", async () => {
		profileDb.updateUsername.mockResolvedValue({ kind: "username-taken" });
		await expect(setUsername()).rejects.toMatchObject({ code: "CONFLICT" });
	});
});
