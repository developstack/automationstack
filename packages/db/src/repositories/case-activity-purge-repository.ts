import { sql } from "drizzle-orm";

import { db } from "../index";
import {
	DELETED_RETENTION_DAYS,
	UPDATED_RETENTION_DAYS,
} from "./project-stats-activity-core";

/**
 * 删除过期的用例操作记录，返回删除的条数。
 * 以前写入的新建记录没有地方读取，所以不论时间都删除。
 */
export async function purgeExpiredCaseActivities(): Promise<number> {
	const result = await db.execute<{ count: number }>(sql`
		with removed as (
			delete from case_activities
			where action = 'created'
				or (action = 'updated' and created_at < now() - ${UPDATED_RETENTION_DAYS}::int * interval '1 day')
				or (action = 'deleted' and created_at < now() - ${DELETED_RETENTION_DAYS}::int * interval '1 day')
			returning 1
		)
		select count(*)::int as count from removed
	`);
	return Number(result.rows[0]?.count ?? 0);
}
