import { and, asc, eq, max, sql } from "drizzle-orm";

import { db } from "../index";
import { testRunAttachments } from "../schema/test-run-attachments";
import type { DbTransaction, RepositoryNotFound } from "./repository-types";
import {
	type AttachmentScope,
	findRunIdInTx,
} from "./test-run-attachment-scopes";
import type { RunWriteLock } from "./test-run-status-core";
import { ensureRunWritable } from "./test-run-status-repository";

/** 附件的显示顺序：用户拖动后的位置，位置相同时按上传顺序。 */
export const ATTACHMENT_ORDER = [
	asc(testRunAttachments.sortOrder),
	asc(testRunAttachments.createdAt),
	asc(testRunAttachments.id),
];

const ofStep = (runCaseId: string, stepId: string) =>
	and(
		eq(testRunAttachments.runCaseId, runCaseId),
		eq(testRunAttachments.stepId, stepId)
	);

/** 新的实际附件排在这个步骤的最后。整条用例的附件不能拖动，总是按上传顺序。 */
export async function nextAttachmentSortOrder(
	tx: DbTransaction,
	runCaseId: string,
	stepId: string | null
): Promise<number> {
	if (stepId === null) {
		return 0;
	}
	const [row] = await tx
		.select({ value: max(testRunAttachments.sortOrder) })
		.from(testRunAttachments)
		.where(ofStep(runCaseId, stepId));
	return (row?.value ?? -1) + 1;
}

export interface ReorderStepAttachmentsInput {
	/** 这个步骤的全部实际附件，按新的顺序。 */
	orderedIds: string[];
	runCaseId: string;
	stepId: string;
}

export type ReorderStepAttachmentsResult =
	| RunWriteLock
	| RepositoryNotFound
	| { kind: "invalid-set" }
	| { kind: "ok"; scope: AttachmentScope };

/** 改变一个步骤的实际附件的顺序。orderedIds 与现有的实际附件不一致时不修改，返回 invalid-set。 */
export function reorderStepAttachments({
	orderedIds,
	runCaseId,
	stepId,
}: ReorderStepAttachmentsInput): Promise<ReorderStepAttachmentsResult> {
	return db.transaction(async (tx) => {
		const runId = await findRunIdInTx(tx, runCaseId);
		if (runId === null) {
			return { kind: "not-found" };
		}
		const writable = await ensureRunWritable(tx, runId);
		if (writable.kind !== "ok") {
			return writable;
		}
		const rows = await tx
			.select({ id: testRunAttachments.id })
			.from(testRunAttachments)
			.where(ofStep(runCaseId, stepId));
		const requested = new Set(orderedIds);
		const sameSet =
			requested.size === orderedIds.length &&
			rows.length === orderedIds.length &&
			rows.every((row) => requested.has(row.id));
		if (!sameSet) {
			return { kind: "invalid-set" };
		}
		await tx
			.update(testRunAttachments)
			.set({
				sortOrder: sql`array_position(${sql.param(orderedIds)}::uuid[], ${testRunAttachments.id}) - 1`,
			})
			.where(ofStep(runCaseId, stepId));
		return {
			kind: "ok",
			scope: { projectId: writable.run.projectId, runCaseId, runId },
		};
	});
}
