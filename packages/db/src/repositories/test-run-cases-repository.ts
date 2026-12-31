import { and, eq, inArray, isNull, max } from "drizzle-orm";
import { db } from "../index";
import { testCases } from "../schema/test-cases";
import { type TestRun, testRunCases } from "../schema/test-runs";
import type { DbTransaction } from "./repository-types";
import { canAssignInTx, defaultRunAssigneeInTx } from "./run-assignee";
import { caseModuleIdsInTx } from "./run-case-module";
import {
	dedupe,
	findInvalidRunCaseIds,
	type InvalidRunCases,
	type RunCaseWriteRejection,
} from "./test-run-case-guards";
import {
	applyRunStatusDerivation,
	ensureRunWritable,
} from "./test-run-status-repository";

export interface AddCasesToRunInput {
	actorId: string | null;
	caseIds: string[];
	runId: string;
}

export type AddCasesToRunResult =
	| RunCaseWriteRejection
	| { invalidCaseIds: string[]; kind: "invalid-cases" }
	| {
			addedRunCaseIds: string[];
			kind: "ok";
			run: TestRun;
			skippedCaseIds: string[];
	  };

async function findInvalidCaseIds(
	tx: DbTransaction,
	projectId: string,
	caseIds: string[]
): Promise<string[]> {
	if (caseIds.length === 0) {
		return [];
	}
	const rows = await tx
		.select({ id: testCases.id })
		.from(testCases)
		.where(
			and(
				eq(testCases.projectId, projectId),
				inArray(testCases.id, caseIds),
				isNull(testCases.deletedAt)
			)
		);
	const owned = new Set(rows.map((row) => row.id));
	return caseIds.filter((id) => !owned.has(id));
}

async function nextSortOrder(
	tx: DbTransaction,
	runId: string
): Promise<number> {
	const [row] = await tx
		.select({ value: max(testRunCases.sortOrder) })
		.from(testRunCases)
		.where(eq(testRunCases.runId, runId));
	return (row?.value ?? -1) + 1;
}

/** 把用例加到最后，指派给创建者。已经在测试任务中的用例不改变，也不在返回值中。 */
async function insertRunCases(
	tx: DbTransaction,
	run: TestRun,
	caseIds: string[]
): Promise<{ caseId: string; id: string }[]> {
	const base = await nextSortOrder(tx, run.id);
	const moduleIds = await caseModuleIdsInTx(tx, caseIds);
	const assigneeId = await defaultRunAssigneeInTx(tx, run);
	return await tx
		.insert(testRunCases)
		.values(
			caseIds.map((caseId, offset) => ({
				assigneeId,
				caseId,
				moduleId: moduleIds.get(caseId),
				runId: run.id,
				sortOrder: base + offset,
			}))
		)
		.onConflictDoNothing()
		.returning({ caseId: testRunCases.caseId, id: testRunCases.id });
}

export function addCasesToRun(
	input: AddCasesToRunInput
): Promise<AddCasesToRunResult> {
	return db.transaction(async (tx) => {
		const writable = await ensureRunWritable(tx, input.runId);
		if (writable.kind !== "ok") {
			return writable;
		}
		const { run } = writable;
		const caseIds = dedupe(input.caseIds);
		const invalidCaseIds = await findInvalidCaseIds(tx, run.projectId, caseIds);
		if (invalidCaseIds.length > 0) {
			return { invalidCaseIds, kind: "invalid-cases" as const };
		}
		if (caseIds.length === 0) {
			return {
				addedRunCaseIds: [],
				kind: "ok" as const,
				run,
				skippedCaseIds: [],
			};
		}
		const inserted = await insertRunCases(tx, run, caseIds);
		const insertedCaseIds = new Set(inserted.map((row) => row.caseId));
		const updated = await applyRunStatusDerivation(tx, {
			actorId: input.actorId,
			run,
		});
		return {
			addedRunCaseIds: inserted.map((row) => row.id),
			kind: "ok" as const,
			run: updated,
			skippedCaseIds: caseIds.filter((id) => !insertedCaseIds.has(id)),
		};
	});
}

export interface RemoveRunCasesInput {
	actorId: string | null;
	runCaseIds: string[];
	runId: string;
}

export type RemoveRunCasesResult =
	| RunCaseWriteRejection
	| { kind: "ok"; removedRunCaseIds: string[]; run: TestRun };

export function removeRunCases(
	input: RemoveRunCasesInput
): Promise<RemoveRunCasesResult> {
	return db.transaction(async (tx) => {
		const writable = await ensureRunWritable(tx, input.runId);
		if (writable.kind !== "ok") {
			return writable;
		}
		const { run } = writable;
		const runCaseIds = dedupe(input.runCaseIds);
		if (runCaseIds.length === 0) {
			return { kind: "ok" as const, removedRunCaseIds: [], run };
		}
		const removed = await tx
			.delete(testRunCases)
			.where(
				and(
					eq(testRunCases.runId, run.id),
					inArray(testRunCases.id, runCaseIds)
				)
			)
			.returning({ id: testRunCases.id });
		const updated = await applyRunStatusDerivation(tx, {
			actorId: input.actorId,
			run,
		});
		return {
			kind: "ok" as const,
			removedRunCaseIds: removed.map((row) => row.id),
			run: updated,
		};
	});
}

export interface AssignRunCasesInput {
	actorId: string;
	assigneeId: string | null;
	runCaseIds: string[];
	runId: string;
}

export type AssignRunCasesResult =
	| InvalidRunCases
	| RunCaseWriteRejection
	| { kind: "invalid-assignee" }
	| { kind: "ok"; run: TestRun; runCaseIds: string[] };

export function assignRunCases(
	input: AssignRunCasesInput
): Promise<AssignRunCasesResult> {
	return db.transaction(async (tx) => {
		const writable = await ensureRunWritable(tx, input.runId);
		if (writable.kind !== "ok") {
			return writable;
		}
		const runCaseIds = dedupe(input.runCaseIds);
		const invalidRunCaseIds = await findInvalidRunCaseIds(
			tx,
			writable.run.id,
			runCaseIds
		);
		if (invalidRunCaseIds.length > 0) {
			return { invalidRunCaseIds, kind: "invalid-run-cases" as const };
		}
		const canAssign = await canAssignInTx(tx, {
			actorId: input.actorId,
			assigneeId: input.assigneeId,
			projectId: writable.run.projectId,
		});
		if (!canAssign) {
			return { kind: "invalid-assignee" as const };
		}
		if (runCaseIds.length === 0) {
			return { kind: "ok" as const, run: writable.run, runCaseIds: [] };
		}
		const updated = await tx
			.update(testRunCases)
			.set({ assigneeId: input.assigneeId })
			.where(inArray(testRunCases.id, runCaseIds))
			.returning({ id: testRunCases.id });
		return {
			kind: "ok" as const,
			run: writable.run,
			runCaseIds: updated.map((row) => row.id),
		};
	});
}

export type AssignAllRunCasesResult =
	| RunCaseWriteRejection
	| { kind: "invalid-assignee" }
	| { kind: "ok"; run: TestRun };

/** 把测试任务中的全部用例指派给一个人，包括已经指派给其他人的用例。 */
export function assignAllRunCases(input: {
	actorId: string;
	assigneeId: string;
	runId: string;
}): Promise<AssignAllRunCasesResult> {
	return db.transaction(async (tx) => {
		const writable = await ensureRunWritable(tx, input.runId);
		if (writable.kind !== "ok") {
			return writable;
		}
		const { run } = writable;
		const canAssign = await canAssignInTx(tx, {
			actorId: input.actorId,
			assigneeId: input.assigneeId,
			projectId: run.projectId,
		});
		if (!canAssign) {
			return { kind: "invalid-assignee" as const };
		}
		await tx
			.update(testRunCases)
			.set({ assigneeId: input.assigneeId })
			.where(eq(testRunCases.runId, run.id));
		return { kind: "ok" as const, run };
	});
}
