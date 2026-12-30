import { localLoginAdminBlocker } from "@automationstack/db/local-login";
import { hashPassword } from "@automationstack/db/password";
import {
	countLocalLoginAdmins,
	getUserByEmail,
	getUserById,
	listUsers,
	listUsersWithProjects,
	setUserDisabled,
	updateUserEmail,
	updateUserPasswordHash,
	updateUserRole,
} from "@automationstack/db/repositories/users-repository";
import {
	toPublicUser,
	type User,
	userRoleEnum,
} from "@automationstack/db/schema/users";
import { z } from "zod";

import { emailSchema, passwordSchema } from "../auth/account-input";
import { adminProcedure } from "../index";

/** 两个平台角色：管理员和普通用户。 */
const roleSchema = z.enum(userRoleEnum.enumValues);

const userIdSchema = z.object({ id: z.uuid() });

const routerErrors = {
	BAD_REQUEST: {},
	CONFLICT: {},
	FORBIDDEN: {},
	NOT_FOUND: {},
} as const;

/**
 * 「不能降级或停用最后一个管理员」只计算可以登录的管理员：有密码、未停用。
 * 没有密码的管理员（以前的 Casdoor 账号）不能登录，所以不计算在内。
 */
async function isLastLocalAdmin(target: User): Promise<boolean> {
	if (localLoginAdminBlocker(target) !== null) {
		return false;
	}
	return (await countLocalLoginAdmins()) <= 1;
}

/** 管理员管理用户。没有新建用户的接口：新用户只能通过邮件邀请加入（ADR 0016）。 */
export const usersRouter = {
	list: adminProcedure.handler(async () =>
		(await listUsers()).map(toPublicUser)
	),
	listWithProjects: adminProcedure.handler(() => listUsersWithProjects()),
	resetPassword: adminProcedure
		.errors(routerErrors)
		.input(userIdSchema.extend({ password: passwordSchema }))
		.handler(async ({ errors, input }) => {
			const user = await getUserById(input.id);
			if (user === null) {
				throw errors.NOT_FOUND({ message: "账号不存在" });
			}
			// 管理员知道这个密码，所以用户下次登录后必须自己修改。
			await updateUserPasswordHash(
				user.id,
				await hashPassword(input.password),
				true
			);
			return { id: user.id };
		}),
	setDisabled: adminProcedure
		.errors(routerErrors)
		.input(userIdSchema.extend({ disabled: z.boolean() }))
		.handler(async ({ context, errors, input }) => {
			const user = await getUserById(input.id);
			if (user === null) {
				throw errors.NOT_FOUND({ message: "账号不存在" });
			}
			if (input.disabled && user.id === context.user.id) {
				throw errors.BAD_REQUEST({ message: "不能停用自己的账号" });
			}
			if (input.disabled && (await isLastLocalAdmin(user))) {
				throw errors.CONFLICT({ message: "不能停用最后一个管理员" });
			}
			const updated = await setUserDisabled(user.id, input.disabled);
			if (updated === null) {
				throw errors.NOT_FOUND({ message: "账号不存在" });
			}
			return toPublicUser(updated);
		}),
	/** 修改或清空邮箱。不需要验证：用户不能收到验证邮件时，由管理员处理。 */
	setEmail: adminProcedure
		.errors(routerErrors)
		.input(userIdSchema.extend({ email: emailSchema.nullable() }))
		.handler(async ({ errors, input }) => {
			const owner =
				input.email === null ? null : await getUserByEmail(input.email);
			if (owner !== null && owner.id !== input.id) {
				throw errors.CONFLICT({ message: "这个邮箱已经有账号" });
			}
			const updated = await updateUserEmail(input.id, input.email);
			if (updated === null) {
				throw errors.NOT_FOUND({ message: "账号不存在" });
			}
			return toPublicUser(updated);
		}),
	setRole: adminProcedure
		.errors(routerErrors)
		.input(userIdSchema.extend({ role: roleSchema }))
		.handler(async ({ context, errors, input }) => {
			const user = await getUserById(input.id);
			if (user === null) {
				throw errors.NOT_FOUND({ message: "账号不存在" });
			}
			if (input.role !== "admin" && user.id === context.user.id) {
				throw errors.BAD_REQUEST({ message: "不能取消自己的管理员身份" });
			}
			if (input.role !== "admin" && (await isLastLocalAdmin(user))) {
				throw errors.CONFLICT({ message: "不能降级最后一个管理员" });
			}
			const updated = await updateUserRole(user.id, input.role);
			if (updated === null) {
				throw errors.NOT_FOUND({ message: "账号不存在" });
			}
			return toPublicUser(updated);
		}),
};
