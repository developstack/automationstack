import { and, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";

import { modules } from "../schema/modules";
import { testCases } from "../schema/test-cases";
import { testRunCases } from "../schema/test-runs";
import { getModuleSubtreeIds } from "./module-subtree";
import type { DbTransaction } from "./repository-types";

async function listRunCaseIds(
	tx: DbTransaction,
	moduleIds: string[]
): Promise<string[]> {
	const rows = await tx
		.selectDistinct({ id: testCases.id })
		.from(testCases)
		.innerJoin(testRunCases, eq(testRunCases.caseId, testCases.id))
		.where(inArray(testCases.moduleId, moduleIds));
	return rows.map((row) => row.id);
}

/**
 * 删除模块、它的子模块和其中的用例（ADR 0014）。调用前必须先用 checkModuleDeleteBlock 检查。
 * 测试任务用过的用例不能删除行：历史测试任务还要显示它们。这些用例和模块只写入 deletedAt，
 * 并清空 sourceRef，这样同一个 sourceRef 可以重新导入。其余的用例删除行。
 */
export async function deleteModuleRows(
	tx: DbTransaction,
	moduleId: string
): Promise<void> {
	const moduleIds = await getModuleSubtreeIds(tx, moduleId);
	const keptCaseIds = await listRunCaseIds(tx, moduleIds);
	if (keptCaseIds.length === 0) {
		await tx.delete(modules).where(eq(modules.id, moduleId));
		return;
	}
	await tx
		.delete(testCases)
		.where(
			and(
				inArray(testCases.moduleId, moduleIds),
				notInArray(testCases.id, keptCaseIds)
			)
		);
	await tx
		.update(testCases)
		.set({
			deletedAt: sql`now()`,
			sourceRef: null,
			updatedAt: sql`${testCases.updatedAt}`,
		})
		.where(
			and(inArray(testCases.id, keptCaseIds), isNull(testCases.deletedAt))
		);
	await tx
		.update(modules)
		.set({ deletedAt: sql`now()` })
		.where(and(inArray(modules.id, moduleIds), isNull(modules.deletedAt)));
}
