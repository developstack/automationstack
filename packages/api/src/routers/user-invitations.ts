import { hashPassword } from "@automationstack/db/password";
import {
	acceptInvitation,
	createInvitation,
	deleteInvitation,
	findUsableInvitation,
	getInvitationById,
	listInvitations,
	renewInvitation,
} from "@automationstack/db/repositories/user-invitations-repository";
import { getUserByEmail } from "@automationstack/db/repositories/users-repository";
import { toPublicUser, userRoleEnum } from "@automationstack/db/schema/users";
import { env } from "@automationstack/env/server";
import { z } from "zod";

import {
	emailSchema,
	linkTokenSchema,
	passwordSchema,
	usernameSchema,
} from "../auth/account-input";
import { createLinkToken, hashLinkToken } from "../auth/link-token";
import { createSessionToken, sessionCookieHeader } from "../auth/session";
import { adminProcedure, publicProcedure } from "../index";
import {
	runInVerificationSlot,
	TOO_MANY_LOGIN_ATTEMPTS_MESSAGE,
} from "../lib/login-rate-limit";
import { invitationMessage } from "../mail/messages";
import {
	isMailAvailable,
	MAIL_UNAVAILABLE_MESSAGE,
	sendPlatformMail,
} from "../mail/settings";

const INVITATION_VALID_DAYS = 7;
const MS_PER_DAY = 86_400_000;

const INVALID_INVITATION_MESSAGE = "邀请链接无效或已过期，请联系管理员重新邀请";
const INVITATION_NOT_FOUND_MESSAGE = "邀请不存在：对方可能已经接受";

const invitationIdSchema = z.object({ id: z.uuid() });

const routerErrors = {
	BAD_REQUEST: {},
	CONFLICT: {},
	NOT_FOUND: {},
	PRECONDITION_FAILED: {},
	TOO_MANY_REQUESTS: {},
} as const;

const expiresAt = () =>
	new Date(Date.now() + INVITATION_VALID_DAYS * MS_PER_DAY);

function sendInvitation(to: string, token: string, inviter: string) {
	return sendPlatformMail(
		invitationMessage({
			inviter,
			to,
			token,
			validDays: INVITATION_VALID_DAYS,
		})
	);
}

/** 邮件邀请（ADR 0015）。管理员管理邀请；preview 和 accept 由没有登录的被邀请人调用。 */
export const userInvitationsRouter = {
	/** 用邀请创建账号，并直接登录。 */
	accept: publicProcedure
		.errors(routerErrors)
		.input(
			z.object({
				password: passwordSchema,
				token: linkTokenSchema,
				username: usernameSchema,
			})
		)
		.handler(async ({ context, errors, input }) => {
			const tokenHash = await hashLinkToken(input.token);
			// 先检查链接再计算密码哈希：无效的链接不消耗 CPU。
			if ((await findUsableInvitation(tokenHash)) === null) {
				throw errors.BAD_REQUEST({ message: INVALID_INVITATION_MESSAGE });
			}
			const hashed = await runInVerificationSlot(() =>
				hashPassword(input.password)
			);
			if (hashed.kind === "saturated") {
				throw errors.TOO_MANY_REQUESTS({
					message: TOO_MANY_LOGIN_ATTEMPTS_MESSAGE,
				});
			}
			const result = await acceptInvitation({
				passwordHash: hashed.value,
				tokenHash,
				username: input.username,
			});
			if (result.kind === "username-taken") {
				throw errors.CONFLICT({ message: "用户名已被占用" });
			}
			if (result.kind === "email-taken") {
				throw errors.BAD_REQUEST({
					message: "这个邮箱已经有账号，请直接登录",
				});
			}
			if (result.kind === "invalid") {
				throw errors.BAD_REQUEST({ message: INVALID_INVITATION_MESSAGE });
			}
			const session = await createSessionToken(
				result.user.id,
				env.SESSION_SECRET
			);
			context.cookies.push(sessionCookieHeader(session, context.secure));
			return toPublicUser(result.user);
		}),
	create: adminProcedure
		.errors(routerErrors)
		.input(
			z.object({
				email: emailSchema,
				role: z.enum(userRoleEnum.enumValues).default("member"),
			})
		)
		.handler(async ({ context, errors, input }) => {
			if (!(await isMailAvailable())) {
				throw errors.PRECONDITION_FAILED({ message: MAIL_UNAVAILABLE_MESSAGE });
			}
			if ((await getUserByEmail(input.email)) !== null) {
				throw errors.CONFLICT({ message: "这个邮箱已经有账号" });
			}
			const { token, tokenHash } = await createLinkToken();
			const invitation = await createInvitation({
				email: input.email,
				expiresAt: expiresAt(),
				invitedBy: context.user.id,
				role: input.role,
				tokenHash,
			});
			if (invitation === null) {
				throw errors.CONFLICT({
					message: "已经邀请过这个邮箱，可以在邀请列表中重新发送",
				});
			}
			const problem = await sendInvitation(
				input.email,
				token,
				context.user.username
			);
			if (problem !== null) {
				// 邮件没有发出，不保留对方收不到的邀请。
				await deleteInvitation(invitation.id);
				throw errors.BAD_REQUEST({ message: problem });
			}
			return { email: invitation.email, id: invitation.id };
		}),
	list: adminProcedure.handler(() => listInvitations()),
	preview: publicProcedure
		.input(z.object({ token: linkTokenSchema }))
		.handler(async ({ input }) => {
			const invitation = await findUsableInvitation(
				await hashLinkToken(input.token)
			);
			return invitation === null ? null : { email: invitation.email };
		}),
	/** 换成新链接并重新发送。发送失败时，旧链接仍然有效。 */
	resend: adminProcedure
		.errors(routerErrors)
		.input(invitationIdSchema)
		.handler(async ({ context, errors, input }) => {
			const invitation = await getInvitationById(input.id);
			if (invitation === null) {
				throw errors.NOT_FOUND({ message: INVITATION_NOT_FOUND_MESSAGE });
			}
			const { token, tokenHash } = await createLinkToken();
			const problem = await sendInvitation(
				invitation.email,
				token,
				context.user.username
			);
			if (problem !== null) {
				throw errors.BAD_REQUEST({ message: problem });
			}
			if (
				!(await renewInvitation(invitation.id, {
					expiresAt: expiresAt(),
					tokenHash,
				}))
			) {
				throw errors.NOT_FOUND({ message: INVITATION_NOT_FOUND_MESSAGE });
			}
			return { email: invitation.email };
		}),
	revoke: adminProcedure
		.errors(routerErrors)
		.input(invitationIdSchema)
		.handler(async ({ errors, input }) => {
			if (!(await deleteInvitation(input.id))) {
				throw errors.NOT_FOUND({ message: INVITATION_NOT_FOUND_MESSAGE });
			}
			return { id: input.id };
		}),
};
