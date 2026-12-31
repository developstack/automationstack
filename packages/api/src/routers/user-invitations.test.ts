import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SESSION_COOKIE } from "../auth/session";
import { callContext, testUser } from "../test-fixtures";
import { userInvitationsRouter } from "./user-invitations";

const mocks = vi.hoisted(() => ({
	acceptInvitation: vi.fn(),
	createInvitation: vi.fn(),
	deleteInvitation: vi.fn(),
	findUsableInvitation: vi.fn(),
	getInvitationById: vi.fn(),
	getUserByEmail: vi.fn(),
	isMailAvailable: vi.fn(),
	renewInvitation: vi.fn(),
	sendPlatformMail: vi.fn(),
}));

vi.mock("@automationstack/env/server", () => ({
	env: {
		CORS_ORIGIN: "https://test.example.com",
		SESSION_SECRET: "test-session-secret-0123456789abcdef",
	},
}));
vi.mock("@automationstack/db/repositories/user-invitations-repository", () => ({
	acceptInvitation: mocks.acceptInvitation,
	createInvitation: mocks.createInvitation,
	deleteInvitation: mocks.deleteInvitation,
	findUsableInvitation: mocks.findUsableInvitation,
	getInvitationById: mocks.getInvitationById,
	listInvitations: vi.fn(),
	renewInvitation: mocks.renewInvitation,
}));
vi.mock("@automationstack/db/repositories/users-repository", () => ({
	getUserByEmail: mocks.getUserByEmail,
}));
vi.mock("@automationstack/db/repositories/project-members-repository", () => ({
	isProjectMember: vi.fn(),
}));
vi.mock("../mail/settings", () => ({
	isMailAvailable: mocks.isMailAvailable,
	MAIL_UNAVAILABLE_MESSAGE: "unavailable",
	sendPlatformMail: mocks.sendPlatformMail,
}));

const ID = "80000000-0000-4000-8000-000000000001";
const EMAIL = "bob@example.com";
const invitation = { email: EMAIL, id: ID };
const admin = callContext(testUser());

const create = (context = admin) =>
	call(userInvitationsRouter.create, { email: EMAIL }, { context });
const resend = () =>
	call(userInvitationsRouter.resend, { id: ID }, { context: admin });

beforeEach(() => {
	vi.resetAllMocks();
	mocks.isMailAvailable.mockResolvedValue(true);
	mocks.getUserByEmail.mockResolvedValue(null);
	mocks.createInvitation.mockResolvedValue(invitation);
	mocks.getInvitationById.mockResolvedValue(invitation);
	mocks.findUsableInvitation.mockResolvedValue(invitation);
	mocks.renewInvitation.mockResolvedValue(true);
	mocks.sendPlatformMail.mockResolvedValue(null);
});

describe("userInvitations.create", () => {
	it("管理员邀请：默认是普通用户，并发送邮件", async () => {
		await expect(create()).resolves.toEqual(invitation);
		expect(mocks.createInvitation).toHaveBeenCalledWith(
			expect.objectContaining({ email: EMAIL, role: "member" })
		);
		expect(mocks.sendPlatformMail).toHaveBeenCalledWith(
			expect.objectContaining({ to: EMAIL })
		);
	});

	it("普通用户不能邀请", async () => {
		await expect(
			create(callContext(testUser({ role: "member" })))
		).rejects.toMatchObject({ code: "FORBIDDEN" });
		expect(mocks.createInvitation).not.toHaveBeenCalled();
	});

	it("邮件发送失败：不保留邀请", async () => {
		mocks.sendPlatformMail.mockResolvedValue("失败");
		await expect(create()).rejects.toMatchObject({
			code: "BAD_REQUEST",
			message: "失败",
		});
		expect(mocks.deleteInvitation).toHaveBeenCalledWith(ID);
	});

	it.each([
		[
			"没有邮件设置",
			() => mocks.isMailAvailable.mockResolvedValue(false),
			"PRECONDITION_FAILED",
		],
		[
			"邮箱已有账号",
			() => mocks.getUserByEmail.mockResolvedValue(testUser()),
			"CONFLICT",
		],
		[
			"邮箱已被邀请",
			() => mocks.createInvitation.mockResolvedValue(null),
			"CONFLICT",
		],
	])("%s：不发送邮件", async (_name, arrange, code) => {
		arrange();
		await expect(create()).rejects.toMatchObject({ code });
		expect(mocks.sendPlatformMail).not.toHaveBeenCalled();
	});
});

describe("userInvitations.resend", () => {
	it("发送成功后换成新链接", async () => {
		await expect(resend()).resolves.toEqual({ email: EMAIL });
		expect(mocks.renewInvitation).toHaveBeenCalledOnce();
	});

	it("发送失败时保留旧链接", async () => {
		mocks.sendPlatformMail.mockResolvedValue("失败");
		await expect(resend()).rejects.toMatchObject({ code: "BAD_REQUEST" });
		expect(mocks.renewInvitation).not.toHaveBeenCalled();
	});
});

describe("userInvitations.accept", () => {
	const accept = (context = callContext(null)) =>
		call(
			userInvitationsRouter.accept,
			{ password: "password-1", token: "t", username: "bob" },
			{ context }
		);

	it("没有登录的用户可以接受，并直接登录", async () => {
		mocks.acceptInvitation.mockResolvedValue({
			kind: "accepted",
			user: testUser({ email: EMAIL, username: "bob" }),
		});
		const context = callContext(null);
		await expect(accept(context)).resolves.toMatchObject({ username: "bob" });
		expect(context.cookies[0]).toContain(SESSION_COOKIE);
	});

	it("链接无效：不创建账号", async () => {
		mocks.findUsableInvitation.mockResolvedValue(null);
		await expect(accept()).rejects.toMatchObject({ code: "BAD_REQUEST" });
		expect(mocks.acceptInvitation).not.toHaveBeenCalled();
	});

	it.each([
		["username-taken", "CONFLICT"],
		["email-taken", "BAD_REQUEST"],
		["invalid", "BAD_REQUEST"],
	])("%s：返回 %s，不登录", async (kind, code) => {
		mocks.acceptInvitation.mockResolvedValue({ kind });
		const context = callContext(null);
		await expect(accept(context)).rejects.toMatchObject({ code });
		expect(context.cookies).toEqual([]);
	});
});
