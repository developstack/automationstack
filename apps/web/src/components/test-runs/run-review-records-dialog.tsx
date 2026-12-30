import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@automationstack/ui/components/dialog";

import { formatDateTime } from "@/components/cases/case-meta";
import { DELETED_ACTOR } from "@/components/test-runs/run-case-events";
import {
	isReviewCompletion,
	type RunEventEntry,
} from "@/components/test-runs/run-reviews";

function ReviewRecord({ actorName, event }: RunEventEntry) {
	const completed = isReviewCompletion(event);
	return (
		<li className="flex flex-col gap-1.5 border-t py-3 first:border-t-0 first:pt-0 last:pb-0">
			<div className="flex flex-wrap items-baseline gap-x-2 text-sm">
				<span className="font-medium">{actorName ?? DELETED_ACTOR}</span>
				<span>{completed ? "标记评审完成" : "退回待评审"}</span>
				<span className="text-muted-foreground text-xs tabular-nums">
					{formatDateTime(event.createdAt)}
				</span>
			</div>
			{completed ? (
				<p
					className={
						event.reason === null
							? "text-muted-foreground text-sm"
							: "wrap-anywhere whitespace-pre-wrap text-sm"
					}
				>
					{event.reason ?? "没有填写评审意见。"}
				</p>
			) : null}
		</li>
	);
}

export interface RunReviewRecordsDialogProps {
	entries: readonly RunEventEntry[];
	onOpenChange: (open: boolean) => void;
	open: boolean;
	runName: string;
}

/** 一个测试任务的评审记录，最近的在最上面。 */
export function RunReviewRecordsDialog({
	entries,
	onOpenChange,
	open,
	runName,
}: RunReviewRecordsDialogProps) {
	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>评审记录</DialogTitle>
					<DialogDescription>{runName}</DialogDescription>
				</DialogHeader>
				<ol className="flex max-h-96 flex-col overflow-y-auto">
					{entries.map((entry) => (
						<ReviewRecord key={entry.event.id} {...entry} />
					))}
				</ol>
			</DialogContent>
		</Dialog>
	);
}
