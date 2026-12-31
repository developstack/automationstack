import { asc, eq, inArray, sql } from "drizzle-orm";

import { db } from "../index";
import { type TestRun, testRunCases } from "../schema/test-runs";
import type { RunCaseWriteRejection } from "./test-run-case-guards";
import { applyRunCaseOrder } from "./test-run-case-order-core";
import { ensureRunWritable } from "./test-run-status-repository";

export interface ReorderRunCasesInput {
	/** 位置改变的用例，按新的相对顺序。 */
	runCaseIds: string[];
	runId: string;
}

export type ReorderRunCasesResult =
	| RunCaseWriteRejection
	| { changed: boolean; kind: "ok"; run: TestRun };

/** 改变测试任务中用例的顺序。只更新位置改变的行。 */
export function reorderRunCases({
	runCaseIds,
	runId,
}: ReorderRunCasesInput): Promise<ReorderRunCasesResult> {
	return db.transaction(async (tx) => {
		const writable = await ensureRunWritable(tx, runId);
		if (writable.kind !== "ok") {
			return writable;
		}
		const rows = await tx
			.select({ id: testRunCases.id, sortOrder: testRunCases.sortOrder })
			.from(testRunCases)
			.where(eq(testRunCases.runId, runId))
			.orderBy(asc(testRunCases.sortOrder), asc(testRunCases.createdAt));
		const currentIds = rows.map((row) => row.id);
		const nextIds = applyRunCaseOrder(currentIds, runCaseIds);
		if (nextIds.every((id, index) => id === currentIds[index])) {
			return { changed: false, kind: "ok" as const, run: writable.run };
		}
		const savedOrder = new Map(rows.map((row) => [row.id, row.sortOrder]));
		const changedIds = nextIds.filter(
			(id, index) => savedOrder.get(id) !== index
		);
		await tx
			.update(testRunCases)
			.set({
				sortOrder: sql`array_position(${sql.param(nextIds)}::uuid[], ${testRunCases.id}) - 1`,
			})
			.where(inArray(testRunCases.id, changedIds));
		return { changed: true, kind: "ok" as const, run: writable.run };
	});
}
