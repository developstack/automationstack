import type { User, UserRole } from "@automationstack/db/schema/users";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { callContext, testUser } from "../test-fixtures";
import { usersRouter } from "./users";

const mocks = vi.hoisted(() => ({
	countLocalLoginAdmins: vi.fn(),
	getUserByEmail: vi.fn(),
	getUserById: vi.fn(),
	setUserDisabled: vi.fn(),
	updateUserEmail: vi.fn(),
	updateUserPasswordHash: vi.fn(),
	updateUserRole: vi.fn(),
}));

vi.mock("@automationstack/db/repositories/users-repository", () => ({
	countLocalLoginAdmins: mocks.countLocalLoginAdmins,
	getUserByEmail: mocks.getUserByEmail,
	getUserById: mocks.getUserById,
	listUsers: vi.fn(),
	listUsersWithProjects: vi.fn(),
	setUserDisabled: mocks.setUserDisabled,
	updateUserEmail: mocks.updateUserEmail,
	updateUserPasswordHash: mocks.updateUserPasswordHash,
	updateUserRole: mocks.updateUserRole,
}));
vi.mock("@automationstack/db/repositories/project-members-repository", () => ({
	isProjectMember: vi.fn(),
}));
vi.mock("@automationstack/db/password", () => ({
	hashPassword: vi.fn((password: string) =>
		Promise.resolve(`hash:${password}`)
	),
	MAX_PASSWORD_LENGTH: 128,
	MIN_PASSWORD_LENGTH: 8,
}));

const actingAdmin = testUser();
const localUser = testUser({
	id: "22222222-2222-4222-8222-222222222222",
	role: "tester",
	username: "bob",
});
const context = callContext(actingAdmin);

const PLATFORM_ROLES = [
	["admin", "管理员"],
	["tester", "测试"],
	["developer", "开发"],
] as const;

function setRole(id: string, role: UserRole) {
	return call(
		usersRouter.setRole,
		{ id, role },
		{ context, path: ["users", "setRole"] }
	);
}

beforeEach(() => {
	vi.clearAllMocks();
	mocks.countLocalLoginAdmins.mockResolvedValue(2);
	mocks.getUserById.mockResolvedValue(localUser);
	mocks.updateUserRole.mockImplementation((_id: string, role: UserRole) =>
		Promise.resolve({ ...localUser, role })
	);
	mocks.setUserDisabled.mockImplementation((_id: string, disabled: boolean) =>
		Promise.resolve({ ...localUser, disabledAt: disabled ? new Date() : null })
	);
});

function setDisabled(id: string, disabled: boolean) {
	return call(
		usersRouter.setDisabled,
		{ disabled, id },
		{ context, path: ["users", "setDisabled"] }
	);
}

it("没有新建用户的接口：新用户只能通过邮件邀请加入", () => {
	expect(usersRouter).not.toHaveProperty("create");
});

describe("users.setRole：用户可以设为两个平台角色", () => {
	it.each(PLATFORM_ROLES)("%s（%s）", async (role, _label) => {
		await expect(setRole(localUser.id, role)).resolves.toMatchObject({
			role,
		});
		expect(mocks.updateUserRole).toHaveBeenCalledWith(localUser.id, role);
	});
});

describe("users.setRole 和 users.setDisabled：保护最后一个可以登录的管理员", () => {
	const lastAdmin: User = { ...localUser, role: "admin" };

	it("不能把自己降级为非管理员", async () => {
		mocks.getUserById.mockResolvedValue(actingAdmin);
		await expect(setRole(actingAdmin.id, "tester")).rejects.toMatchObject({
			code: "BAD_REQUEST",
			message: "不能取消自己的管理员身份",
		});
		expect(mocks.updateUserRole).not.toHaveBeenCalled();
	});

	it("不能停用自己的账号", async () => {
		mocks.getUserById.mockResolvedValue(actingAdmin);
		await expect(setDisabled(actingAdmin.id, true)).rejects.toMatchObject({
			code: "BAD_REQUEST",
			message: "不能停用自己的账号",
		});
		expect(mocks.setUserDisabled).not.toHaveBeenCalled();
	});

	it.each([
		["降级", () => setRole(lastAdmin.id, "tester"), "不能降级最后一个管理员"],
		["停用", () => setDisabled(lastAdmin.id, true), "不能停用最后一个管理员"],
	])("只剩一个可以登录的管理员：不能%s", async (_name, act, message) => {
		mocks.getUserById.mockResolvedValue(lastAdmin);
		mocks.countLocalLoginAdmins.mockResolvedValue(1);
		await expect(act()).rejects.toMatchObject({ code: "CONFLICT", message });
		expect(mocks.updateUserRole).not.toHaveBeenCalled();
		expect(mocks.setUserDisabled).not.toHaveBeenCalled();
	});

	it("没有本地密码的管理员不计入：降级不受限制", async () => {
		mocks.getUserById.mockResolvedValue({ ...lastAdmin, passwordHash: null });
		mocks.countLocalLoginAdmins.mockResolvedValue(1);
		await expect(setRole(lastAdmin.id, "tester")).resolves.toMatchObject({
			role: "tester",
		});
	});

	it("还有其他管理员：可以停用，也可以恢复", async () => {
		mocks.getUserById.mockResolvedValue(lastAdmin);
		await expect(setDisabled(lastAdmin.id, true)).resolves.toMatchObject({
			disabledAt: expect.any(Date),
		});
		await expect(setDisabled(lastAdmin.id, false)).resolves.toMatchObject({
			disabledAt: null,
		});
	});
});

describe("users.resetPassword", () => {
	it("以前的 Casdoor 账号也可以重置密码，用户下次登录后必须修改密码", async () => {
		mocks.getUserById.mockResolvedValue({ ...localUser, passwordHash: null });
		await expect(
			call(
				usersRouter.resetPassword,
				{ id: localUser.id, password: "password-2" },
				{ context, path: ["users", "resetPassword"] }
			)
		).resolves.toEqual({ id: localUser.id });
		expect(mocks.updateUserPasswordHash).toHaveBeenCalledWith(
			localUser.id,
			"hash:password-2",
			true
		);
	});

	it("账号不存在：NOT_FOUND，不写数据库", async () => {
		mocks.getUserById.mockResolvedValue(null);
		await expect(
			call(
				usersRouter.resetPassword,
				{ id: localUser.id, password: "password-2" },
				{ context, path: ["users", "resetPassword"] }
			)
		).rejects.toMatchObject({ code: "NOT_FOUND" });
		expect(mocks.updateUserPasswordHash).not.toHaveBeenCalled();
	});
});

describe("非管理员不能管理用户", () => {
	it("非管理员：FORBIDDEN，不写数据库", async () => {
		const caller = callContext({ ...actingAdmin, role: "tester" });
		await expect(
			call(
				usersRouter.setRole,
				{ id: localUser.id, role: "admin" },
				{ context: caller, path: ["users", "setRole"] }
			)
		).rejects.toMatchObject({ code: "FORBIDDEN" });
		expect(mocks.updateUserRole).not.toHaveBeenCalled();
	});
});

describe("users.setEmail", () => {
	const setEmail = (email: string | null) =>
		call(usersRouter.setEmail, { email, id: localUser.id }, { context });

	beforeEach(() => {
		mocks.getUserByEmail.mockResolvedValue(null);
		mocks.updateUserEmail.mockImplementation((_id: string, email) =>
			Promise.resolve({ ...localUser, email })
		);
	});

	it.each([
		["保存为小写", "Bob@Example.com", "bob@example.com"],
		["null 表示清空", null, null],
	])("%s", async (_name, email, saved) => {
		await expect(setEmail(email)).resolves.toMatchObject({ email: saved });
	});

	it("邮箱属于其他账号：CONFLICT，不写数据库", async () => {
		mocks.getUserByEmail.mockResolvedValue(actingAdmin);
		await expect(setEmail("a@example.com")).rejects.toMatchObject({
			code: "CONFLICT",
		});
		expect(mocks.updateUserEmail).not.toHaveBeenCalled();
	});
});
