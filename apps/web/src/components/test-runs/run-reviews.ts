import type { client } from "@/utils/orpc";

export type RunEventEntry = Awaited<
	ReturnType<typeof client.testRuns.listEvents>
>[number];

type StatusChange = Pick<RunEventEntry["event"], "fromStatus" | "toStatus">;

export function isReviewCompletion(event: StatusChange): boolean {
	return event.fromStatus === "pending_review" && event.toStatus === "ready";
}

function isReviewReturn(event: StatusChange): boolean {
	return event.fromStatus === "ready" && event.toStatus === "pending_review";
}

/** 评审记录：评审完成和退回待评审，保持状态变更记录的顺序。从来没有评审完成时为空。 */
export function reviewEntries(
	entries: readonly RunEventEntry[]
): RunEventEntry[] {
	return entries.filter(
		({ event }) => isReviewCompletion(event) || isReviewReturn(event)
	);
}
