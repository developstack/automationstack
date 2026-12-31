import { MAX_PASSWORD_LENGTH } from "@automationstack/db/password";
import {
	confirmEmailChange,
	deleteEmailChangeRequest,
	deleteUserAvatar,
	findEmailChangeRequest,
	saveEmailChangeRequest,
	saveUserAvatar,
	updateUsername,
} from "@automationstack/db/repositories/profile-repository";
import { getUserByEmail } from "@automationstack/db/repositories/users-repository";
import { z } from "zod";

import {
	emailSchema,
	linkTokenSchema,
	usernameSchema,
} from "../auth/account-input";
import { avatarInputSchema, isAvatarImage } from "../auth/avatar-image";
import { createLinkToken, hashLinkToken } from "../auth/link-token";
import { verifyOwnPassword } from "../auth/verify-own-password";
import { protectedProcedure, publicProcedure } from "../index";
import { TOO_MANY_LOGIN_ATTEMPTS_MESSAGE } from "../lib/login-rate-limit";
import { getClientIp } from "../lib/request-client-ip";
import { emailVerificationMessage } from "../mail/messages";
import {
	isMailAvailable,
	MAIL_UNAVAILABLE_MESSAGE,
	sendPlatformMail,
} from "../mail/settings";

const MS_PER_MINUTE = 60_000;
const VERIFICATION_VALID_MINUTES = 60;
/** 同一个用户两次发送之间的最短时间。 */
const RESEND_COOLDOWN_MINUTES = 1;

const EMAIL_TAKEN_MESSAGE = "这个邮箱已经有账号";
const INVALID_LINK_MESSAGE = "验证链接无效或已过期，请重新发送";

const routerErrors = {
	BAD_REQUEST: {},
	CONFLICT: {},
	PRECONDITION_FAILED: {},
	TOO_MANY_REQUESTS: {},
} as const;

/** 保存等待验证的新邮箱。距离上次发送太近时不保存，saved 为 false。 */
async function saveEmailChange(userId: string, email: string) {
	const { token, tokenHash } = await createLinkToken();
	const now = Date.now();
	const saved = await saveEmailChangeRequest({
		cooldownStart: new Date(now - RESEND_COOLDOWN_MINUTES * MS_PER_MINUTE),
		createdAt: new Date(now),
		email,
		expiresAt: new Date(now + VERIFICATION_VALID_MINUTES * MS_PER_MINUTE),
		tokenHash,
		userId,
	});
	return { saved, token, tokenHash };
}

/** 用户管理自己的资料（ADR 0016）。 */
export const profileRouter = {
	/** 使用邮件中的验证链接。用户可能在另一个没有登录的浏览器中打开它。 */
	confirmEmail: publicProcedure
		.errors(routerErrors)
		.input(z.object({ token: linkTokenSchema }))
		.handler(async ({ errors, input }) => {
			const result = await confirmEmailChange(await hashLinkToken(input.token));
			if (result.kind === "invalid") {
				throw errors.BAD_REQUEST({ message: INVALID_LINK_MESSAGE });
			}
			if (result.kind === "email-taken") {
				throw errors.CONFLICT({ message: EMAIL_TAKEN_MESSAGE });
			}
			return { email: result.email };
		}),
	previewEmail: publicProcedure
		.input(z.object({ token: linkTokenSchema }))
		.handler(async ({ input }) =>
			findEmailChangeRequest(await hashLinkToken(input.token))
		),
	removeAvatar: protectedProcedure.handler(async ({ context }) => {
		await deleteUserAvatar(context.user.id);
		return { ok: true };
	}),
	/**
	 * 把验证链接发到新邮箱。用户打开链接后，新邮箱才生效。
	 * 邮箱可以用来重置密码，所以必须先输入当前密码。
	 */
	requestEmailChange: protectedProcedure
		.errors(routerErrors)
		.input(
			z.object({
				currentPassword: z.string().min(1).max(MAX_PASSWORD_LENGTH),
				email: emailSchema,
			})
		)
		.handler(async ({ context, errors, input }) => {
			const { user } = context;
			if (input.email === user.email) {
				throw errors.BAD_REQUEST({ message: "新邮箱与当前邮箱相同" });
			}
			if (!(await isMailAvailable())) {
				throw errors.PRECONDITION_FAILED({ message: MAIL_UNAVAILABLE_MESSAGE });
			}
			const check = await verifyOwnPassword(
				user,
				input.currentPassword,
				getClientIp()
			);
			if (check.kind === "rate-limited") {
				throw errors.TOO_MANY_REQUESTS({
					message: TOO_MANY_LOGIN_ATTEMPTS_MESSAGE,
				});
			}
			if (check.kind !== "ok") {
				throw errors.BAD_REQUEST({ message: "当前密码错误" });
			}
			if ((await getUserByEmail(input.email)) !== null) {
				throw errors.CONFLICT({ message: EMAIL_TAKEN_MESSAGE });
			}
			const { saved, token, tokenHash } = await saveEmailChange(
				user.id,
				input.email
			);
			if (!saved) {
				throw errors.TOO_MANY_REQUESTS({
					message: `验证邮件刚刚发送过，请 ${RESEND_COOLDOWN_MINUTES} 分钟后再试`,
				});
			}
			const problem = await sendPlatformMail(
				emailVerificationMessage({
					to: input.email,
					token,
					username: user.username,
					validMinutes: VERIFICATION_VALID_MINUTES,
				})
			);
			if (problem !== null) {
				await deleteEmailChangeRequest(tokenHash);
				throw errors.BAD_REQUEST({ message: problem });
			}
			return { email: input.email };
		}),
	setAvatar: protectedProcedure
		.errors(routerErrors)
		.input(avatarInputSchema)
		.handler(async ({ context, errors, input }) => {
			if (!isAvatarImage(input)) {
				throw errors.BAD_REQUEST({ message: "文件不是可以使用的图片" });
			}
			return {
				avatarId: await saveUserAvatar({ ...input, userId: context.user.id }),
			};
		}),
	setUsername: protectedProcedure
		.errors(routerErrors)
		.input(z.object({ username: usernameSchema }))
		.handler(async ({ context, errors, input }) => {
			const result = await updateUsername(context.user.id, input.username);
			if (result.kind === "username-taken") {
				throw errors.CONFLICT({ message: "用户名已被占用" });
			}
			return { username: result.user.username };
		}),
};
