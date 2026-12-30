import { hashPassword } from "@automationstack/db/password";
import {
	findPasswordResetUser,
	resetPasswordWithToken,
	savePasswordResetToken,
} from "@automationstack/db/repositories/password-reset-repository";
import { getUserByEmail } from "@automationstack/db/repositories/users-repository";
import type { User } from "@automationstack/db/schema/users";
import { z } from "zod";

import {
	emailSchema,
	linkTokenSchema,
	passwordSchema,
} from "../auth/account-input";
import { createLinkToken, hashLinkToken } from "../auth/link-token";
import { publicProcedure } from "../index";
import {
	checkLoginGate,
	recordLoginSuccess,
	runInVerificationSlot,
} from "../lib/login-rate-limit";
import { getClientIp } from "../lib/request-client-ip";
import { passwordResetMessage } from "../mail/messages";
import { isMailAvailable, sendPlatformMail } from "../mail/settings";

const MS_PER_MINUTE = 60_000;
const RESET_VALID_MINUTES = 60;
/** 同一个用户两次发送之间的最短时间。 */
const RESEND_COOLDOWN_MINUTES = 1;

const TOO_MANY_REQUESTS_MESSAGE = "操作过于频繁，请稍后再试";
const INVALID_LINK_MESSAGE = "重置链接无效或已过期，请重新申请";

async function sendResetLink(user: User, email: string): Promise<void> {
	const { token, tokenHash } = await createLinkToken();
	const now = Date.now();
	const saved = await savePasswordResetToken({
		cooldownStart: new Date(now - RESEND_COOLDOWN_MINUTES * MS_PER_MINUTE),
		createdAt: new Date(now),
		expiresAt: new Date(now + RESET_VALID_MINUTES * MS_PER_MINUTE),
		tokenHash,
		userId: user.id,
	});
	if (!saved) {
		return;
	}
	const problem = await sendPlatformMail(
		passwordResetMessage({
			to: email,
			token,
			username: user.username,
			validMinutes: RESET_VALID_MINUTES,
		})
	);
	if (problem !== null) {
		throw new Error(problem);
	}
}

/** 忘记密码（ADR 0015）。所有接口都由没有登录的用户调用。 */
export const passwordResetRouter = {
	/** 重置链接所属的用户名。链接不能使用时返回 null。 */
	preview: publicProcedure
		.input(z.object({ token: linkTokenSchema }))
		.handler(async ({ input }) => {
			const user = await findPasswordResetUser(
				await hashLinkToken(input.token)
			);
			return user === null ? null : { username: user.username };
		}),
	/**
	 * 发送重置链接。邮箱有没有账号都返回相同的结果，并且不等待发送完成：
	 * 否则别人可以从结果或响应时间知道哪个邮箱有账号。
	 */
	request: publicProcedure
		.errors({ PRECONDITION_FAILED: {}, TOO_MANY_REQUESTS: {} })
		.input(z.object({ email: emailSchema }))
		.handler(async ({ errors, input }) => {
			const gate = checkLoginGate({
				clientIp: getClientIp(),
				username: input.email,
			});
			if (gate.kind === "rejected") {
				throw errors.TOO_MANY_REQUESTS({ message: TOO_MANY_REQUESTS_MESSAGE });
			}
			if (!(await isMailAvailable())) {
				throw errors.PRECONDITION_FAILED({
					message: "平台还不能发送邮件，请联系管理员重置密码",
				});
			}
			const user = await getUserByEmail(input.email);
			if (user !== null && user.disabledAt === null) {
				sendResetLink(user, input.email).catch((error: unknown) => {
					console.error("发送重置密码的邮件失败：", error);
				});
			}
			return { ok: true };
		}),
	reset: publicProcedure
		.errors({ BAD_REQUEST: {}, TOO_MANY_REQUESTS: {} })
		.input(z.object({ password: passwordSchema, token: linkTokenSchema }))
		.handler(async ({ errors, input }) => {
			const tokenHash = await hashLinkToken(input.token);
			// 先检查链接再计算密码哈希：无效的链接不消耗 CPU。
			if ((await findPasswordResetUser(tokenHash)) === null) {
				throw errors.BAD_REQUEST({ message: INVALID_LINK_MESSAGE });
			}
			const hashed = await runInVerificationSlot(() =>
				hashPassword(input.password)
			);
			if (hashed.kind === "saturated") {
				throw errors.TOO_MANY_REQUESTS({ message: TOO_MANY_REQUESTS_MESSAGE });
			}
			const user = await resetPasswordWithToken({
				passwordHash: hashed.value,
				tokenHash,
			});
			if (user === null) {
				throw errors.BAD_REQUEST({ message: INVALID_LINK_MESSAGE });
			}
			// 忘记密码前的输错次数不再限制这次登录。
			recordLoginSuccess({ clientIp: getClientIp(), username: user.username });
			return { username: user.username };
		}),
};
