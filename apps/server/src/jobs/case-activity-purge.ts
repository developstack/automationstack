import { purgeExpiredCaseActivities } from "@automationstack/db/repositories/case-activity-purge-repository";
import { env } from "@automationstack/env/server";
import type { PgBoss } from "pg-boss";

const JOB_NAME = "case-activity-purge";

/** 每天 03:30，在自动提交扫描的默认时间之后。 */
const PURGE_CRON = "30 3 * * *";

async function handleCaseActivityPurge(): Promise<void> {
	try {
		const count = await purgeExpiredCaseActivities();
		if (count > 0) {
			console.log(`已删除 ${count} 条过期的用例操作记录`);
		}
	} catch (error) {
		console.error("清理用例操作记录失败：", error);
	}
}

export async function registerCaseActivityPurge(boss: PgBoss): Promise<void> {
	await boss.createQueue(JOB_NAME);
	await boss.schedule(JOB_NAME, PURGE_CRON, undefined, {
		tz: env.AUTO_SUBMIT_SCAN_TZ,
	});
	await boss.work(JOB_NAME, handleCaseActivityPurge);
}
