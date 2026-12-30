import { z } from "zod";

import { emailSchema } from "../auth/account-input";
import { adminProcedure } from "../index";
import { testMessage } from "../mail/messages";
import {
	getMailSettingsView,
	type MailSettingsView,
	saveEffectiveMailSettings,
	sendPlatformMail,
} from "../mail/settings";
import { saveMailSettingsSchema } from "../mail/settings-input";

/** 邮件设置：用哪个 SMTP 服务器发送邀请和重置密码的邮件。只有管理员可以使用。 */
export const mailSettingsRouter = {
	get: adminProcedure.handler(
		(): Promise<MailSettingsView> => getMailSettingsView()
	),
	save: adminProcedure
		.errors({ BAD_REQUEST: {}, PRECONDITION_FAILED: {} })
		.input(saveMailSettingsSchema)
		.handler(async ({ context, errors, input }): Promise<MailSettingsView> => {
			const outcome = await saveEffectiveMailSettings(input, context.user.id);
			if (outcome.kind === "invalid") {
				throw errors.BAD_REQUEST({ message: outcome.message });
			}
			if (outcome.kind === "master-key-missing") {
				throw errors.PRECONDITION_FAILED({
					message:
						"不能加密保存密码：服务端没有配置 SECRET_ENCRYPTION_KEY（openssl rand -base64 32）",
				});
			}
			return await getMailSettingsView();
		}),
	/** 用已保存的设置发送一封测试邮件。 */
	sendTest: adminProcedure
		.errors({ BAD_REQUEST: {} })
		.input(z.object({ to: emailSchema }))
		.handler(async ({ errors, input }) => {
			const problem = await sendPlatformMail(testMessage(input.to));
			if (problem !== null) {
				throw errors.BAD_REQUEST({ message: problem });
			}
			return { ok: true };
		}),
};
