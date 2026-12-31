import { and, eq, isNull } from "drizzle-orm";

import { db } from "../index";
import { testRunEvents } from "../schema/test-run-events";
import {
	type TestRun,
	type TestRunStatus,
	testRuns,
} from "../schema/test-runs";
import {
	classifySubmitRejection,
	evaluateRunUnlockable,
	evaluateRunVoidable,
	type RunWriteLock,
	type SubmitTestRunResult,
	type UnlockTestRunRejection,
	type VoidTestRunRejection,
} from "./test-run-status-core";
import {
	countRunConclusions,
	ensureRunWritable,
	lockTestRun,
} from "./test-run-status-repository";

export interface RunStatusActionInput {
	actorId: string | null;
	runId: string;
}

export type MarkReviewedResult =
	| RunWriteLock
	| { kind: "invalid-status"; status: TestRunStatus }
	| { kind: "not-found" }
	| { kind: "ok"; run: TestRun };

export interface MarkReviewedInput extends RunStatusActionInput {
	/** 评审意见，保存在状态变更记录的 reason 中。 */
	comment: string | null;
}

export function markTestRunReviewed(
	input: MarkReviewedInput
): Promise<MarkReviewedResult> {
	return db.transaction(async (tx) => {
		const writable = await ensureRunWritable(tx, input.runId);
		if (writable.kind !== "ok") {
			return writable;
		}
		const { run } = writable;
		if (run.status !== "pending_review") {
			return { kind: "invalid-status" as const, status: run.status };
		}
		const now = new Date();
		const [updated] = await tx
			.update(testRuns)
			.set({ reviewedAt: now, reviewedBy: input.actorId, status: "ready" })
			.where(eq(testRuns.id, run.id))
			.returning();
		if (!updated) {
			throw new Error("markTestRunReviewed: update returned no row");
		}
		await tx.insert(testRunEvents).values({
			actorId: input.actorId,
			fromStatus: "pending_review",
			reason: input.comment,
			runId: run.id,
			toStatus: "ready",
		});
		return { kind: "ok" as const, run: updated };
	});
}

export type UnmarkReviewedResult =
	| MarkReviewedResult
	| { concludedCount: number; kind: "has-results" };

export function unmarkTestRunReviewed(
	input: RunStatusActionInput
): Promise<UnmarkReviewedResult> {
	return db.transaction(async (tx) => {
		const writable = await ensureRunWritable(tx, input.runId);
		if (writable.kind !== "ok") {
			return writable;
		}
		const { run } = writable;
		if (run.status !== "ready") {
			return { kind: "invalid-status" as const, status: run.status };
		}
		const counts = await countRunConclusions(tx, run.id);
		const concludedCount = counts.total - counts.untested;
		if (concludedCount > 0) {
			return { concludedCount, kind: "has-results" as const };
		}
		const [updated] = await tx
			.update(testRuns)
			.set({ reviewedAt: null, reviewedBy: null, status: "pending_review" })
			.where(eq(testRuns.id, run.id))
			.returning();
		if (!updated) {
			throw new Error("unmarkTestRunReviewed: update returned no row");
		}
		await tx.insert(testRunEvents).values({
			actorId: input.actorId,
			fromStatus: "ready",
			runId: run.id,
			toStatus: "pending_review",
		});
		return { kind: "ok" as const, run: updated };
	});
}

export function submitTestRun(
	input: RunStatusActionInput
): Promise<SubmitTestRunResult> {
	return db.transaction(async (tx) => {
		const [updated] = await tx
			.update(testRuns)
			.set({
				status: "submitted",
				submittedAt: new Date(),
				submittedBy: input.actorId,
			})
			.where(
				and(
					eq(testRuns.id, input.runId),
					eq(testRuns.status, "completed"),
					isNull(testRuns.submittedAt)
				)
			)
			.returning();
		if (!updated) {
			const [run] = await tx
				.select()
				.from(testRuns)
				.where(eq(testRuns.id, input.runId))
				.limit(1);
			return classifySubmitRejection(run);
		}
		await tx.insert(testRunEvents).values({
			actorId: input.actorId,
			fromStatus: "completed",
			runId: updated.id,
			toStatus: "submitted",
		});
		return { kind: "submitted" as const, run: updated };
	});
}

export interface VoidTestRunInput extends RunStatusActionInput {
	reason: string | null;
}

export type VoidTestRunResult =
	| VoidTestRunRejection
	| { kind: "ok"; run: TestRun };

/** 作废测试任务。权限由调用方检查；这里在行锁内检查状态，作废后测试任务只读。 */
export function voidTestRun(
	input: VoidTestRunInput
): Promise<VoidTestRunResult> {
	return db.transaction(async (tx) => {
		const voidable = evaluateRunVoidable(await lockTestRun(tx, input.runId));
		if (voidable.kind !== "ok") {
			return voidable;
		}
		const { run } = voidable;
		const [updated] = await tx
			.update(testRuns)
			.set({
				status: "voided",
				voidedAt: new Date(),
				voidedBy: input.actorId,
				voidReason: input.reason,
			})
			.where(eq(testRuns.id, run.id))
			.returning();
		if (!updated) {
			throw new Error("voidTestRun: update returned no row");
		}
		await tx.insert(testRunEvents).values({
			actorId: input.actorId,
			fromStatus: run.status,
			reason: input.reason,
			runId: run.id,
			toStatus: "voided",
		});
		return { kind: "ok" as const, run: updated };
	});
}

export const UNLOCK_REASON = "管理员解锁";

export type UnlockTestRunResult =
	| UnlockTestRunRejection
	| { kind: "ok"; run: TestRun };

/**
 * 解锁已提交的测试任务：状态回到「已完成」，可以再修改和再提交。权限由调用方检查。
 * 完成时间改为解锁的时刻，自动提交从这时重新计时；否则下一次读取会立即再次自动提交。
 */
export function unlockTestRun(
	input: RunStatusActionInput
): Promise<UnlockTestRunResult> {
	return db.transaction(async (tx) => {
		const unlockable = evaluateRunUnlockable(
			await lockTestRun(tx, input.runId)
		);
		if (unlockable.kind !== "ok") {
			return unlockable;
		}
		const { run } = unlockable;
		const [updated] = await tx
			.update(testRuns)
			.set({
				completedAt: new Date(),
				status: "completed",
				submittedAt: null,
				submittedBy: null,
			})
			.where(eq(testRuns.id, run.id))
			.returning();
		if (!updated) {
			throw new Error("unlockTestRun: update returned no row");
		}
		await tx.insert(testRunEvents).values({
			actorId: input.actorId,
			fromStatus: "submitted",
			reason: UNLOCK_REASON,
			runId: run.id,
			toStatus: "completed",
		});
		return { kind: "ok" as const, run: updated };
	});
}
