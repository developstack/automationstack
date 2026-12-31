import type { TestRun } from "@automationstack/db/schema/test-runs";
import { Button } from "@automationstack/ui/components/button";
import { useCallback, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/status/status-badge";
import { AssignRunDialog } from "@/components/test-runs/assign-run-dialog";
import { RunDescriptionTip } from "@/components/test-runs/run-description-tip";
import type { MyProgress } from "@/components/test-runs/run-execution-meta";
import { RunRecordsMenu } from "@/components/test-runs/run-records-menu";
import { RunReviewDialog } from "@/components/test-runs/run-review-dialog";
import {
	type RunView,
	RunViewSwitch,
} from "@/components/test-runs/run-view-switch";
import {
	formatPassRate,
	isTestRunLocked,
	type RunCounts,
	testRunProgress,
} from "@/components/test-runs/test-run-rates";
import { useUnmarkRunReviewed } from "@/components/test-runs/use-test-run-mutations";

export const RUN_EXECUTION_HEADER_CLASS = "px-4 pt-4 pb-3";

export interface RunExecutionHeaderProps {
	counts: RunCounts;
	mine: MyProgress;
	onViewChange: (view: RunView) => void;
	projectId: string;
	run: TestRun;
	view: RunView;
}

function ReviewActions({ run }: { run: TestRun }) {
	const [reviewOpen, setReviewOpen] = useState(false);
	const unmarkReviewed = useUnmarkRunReviewed();
	const openReview = useCallback(() => setReviewOpen(true), []);
	const closeReview = useCallback(() => setReviewOpen(false), []);
	const handleUnmark = useCallback(
		() => unmarkReviewed.mutate({ runId: run.id }),
		[unmarkReviewed, run.id]
	);

	if (run.status === "pending_review") {
		return (
			<>
				<Button onClick={openReview} type="button">
					标记评审完成
				</Button>
				<RunReviewDialog
					onClose={closeReview}
					open={reviewOpen}
					runId={run.id}
					runName={run.name}
				/>
			</>
		);
	}
	if (run.status === "ready") {
		return (
			<Button
				aria-disabled={unmarkReviewed.isPending || undefined}
				onClick={unmarkReviewed.isPending ? undefined : handleUnmark}
				type="button"
				variant="outline"
			>
				退回待评审
			</Button>
		);
	}
	return null;
}

/** 把整个测试任务指派给一个人。 */
function AssignRunButton({ run }: { run: TestRun }) {
	const [open, setOpen] = useState(false);
	const show = useCallback(() => setOpen(true), []);
	const hide = useCallback(() => setOpen(false), []);
	return (
		<>
			<Button onClick={show} type="button" variant="outline">
				整个任务指派给…
			</Button>
			<AssignRunDialog
				onClose={hide}
				open={open}
				projectId={run.projectId}
				runId={run.id}
				runName={run.name}
			/>
		</>
	);
}

export function RunExecutionHeader({
	counts,
	mine,
	onViewChange,
	projectId,
	run,
	view,
}: RunExecutionHeaderProps) {
	const progress = testRunProgress(counts);

	return (
		<PageHeader
			actions={
				<>
					<RunViewSwitch onChange={onViewChange} value={view} />
					{isTestRunLocked(run.status) || counts.total === 0 ? null : (
						<AssignRunButton run={run} />
					)}
					<ReviewActions run={run} />
					<RunRecordsMenu
						hasReport={progress.done > 0}
						projectId={projectId}
						runId={run.id}
						runName={run.name}
					/>
				</>
			}
			badge={
				<>
					<StatusBadge kind="runStatus" value={run.status} />
					<RunDescriptionTip description={run.description} runName={run.name} />
				</>
			}
			className={RUN_EXECUTION_HEADER_CLASS}
			summary={
				<span className="tabular-nums">
					完成 {progress.done}/{progress.total}
					{mine.total > 0 ? ` · 我的 ${mine.done}/${mine.total}` : null} ·
					通过率 {formatPassRate(counts)}
				</span>
			}
			title={run.name}
		/>
	);
}
