import { eq } from "drizzle-orm";

import { db } from "../index";
import {
	MAIL_SETTINGS_ROW_ID,
	type MailSettingsRow,
	mailSettings,
} from "../schema/mail-settings";
import {
	type ChangedSettingsField,
	settingsChangeLog,
} from "../schema/settings-change-log";

const MAIL_SETTINGS_KEY = "mail";

export async function getMailSettingsRow(): Promise<MailSettingsRow | null> {
	const [row] = await db
		.select()
		.from(mailSettings)
		.where(eq(mailSettings.id, MAIL_SETTINGS_ROW_ID))
		.limit(1);
	return row ?? null;
}

export type MailSettingsValues = Omit<
	MailSettingsRow,
	"id" | "updatedAt" | "updatedBy"
>;

/** 保存邮件设置，并在同一个事务中写一条修改记录。 */
export function saveMailSettings(input: {
	actorId: string;
	changedFields: ChangedSettingsField[];
	values: MailSettingsValues;
}): Promise<void> {
	const values = {
		...input.values,
		updatedAt: new Date(),
		updatedBy: input.actorId,
	};
	return db.transaction(async (tx) => {
		await tx
			.insert(mailSettings)
			.values({ ...values, id: MAIL_SETTINGS_ROW_ID })
			.onConflictDoUpdate({ set: values, target: mailSettings.id });
		await tx.insert(settingsChangeLog).values({
			actorId: input.actorId,
			changedFields: input.changedFields,
			settingsKey: MAIL_SETTINGS_KEY,
		});
	});
}
