import { Button } from "@automationstack/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@automationstack/ui/components/dropdown-menu";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
	ChevronDownIcon,
	ClipboardCheckIcon,
	FileTextIcon,
} from "lucide-react";
import { useCallback, useState } from "react";

import { RunReviewRecordsDialog } from "@/components/test-runs/run-review-records-dialog";
import { reviewEntries } from "@/components/test-runs/run-reviews";
import { orpc } from "@/utils/orpc";

export interface RunRecordsMenuProps {
	/** 至少一条用例有结论，报告中才有内容。 */
	hasReport: boolean;
	projectId: string;
	runId: string;
	runName: string;
}

function ReportMenuItem({
	projectId,
	runId,
}: Pick<RunRecordsMenuProps, "projectId" | "runId">) {
	return (
		<DropdownMenuItem
			render={
				<Link
					params={{ projectId, runId }}
					to="/projects/$projectId/test-runs/$runId/report"
				/>
			}
		>
			<FileTextIcon aria-hidden="true" />
			测试报告
		</DropdownMenuItem>
	);
}

/** 评审记录和测试报告的入口。只显示已经有内容的项目，都没有时不显示按钮。 */
export function RunRecordsMenu({
	hasReport,
	projectId,
	runId,
	runName,
}: RunRecordsMenuProps) {
	const eventsQuery = useQuery(
		orpc.testRuns.listEvents.queryOptions({ input: { runId } })
	);
	const reviews = reviewEntries(eventsQuery.data ?? []);
	const [reviewsOpen, setReviewsOpen] = useState(false);
	const openReviews = useCallback(() => setReviewsOpen(true), []);

	if (reviews.length === 0 && !hasReport) {
		return null;
	}
	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button type="button" variant="outline">
							查看记录
							<ChevronDownIcon aria-hidden="true" data-icon="inline-end" />
						</Button>
					}
				/>
				<DropdownMenuContent align="end">
					{reviews.length > 0 ? (
						<DropdownMenuItem onClick={openReviews}>
							<ClipboardCheckIcon aria-hidden="true" />
							评审记录
						</DropdownMenuItem>
					) : null}
					{hasReport ? (
						<ReportMenuItem projectId={projectId} runId={runId} />
					) : null}
				</DropdownMenuContent>
			</DropdownMenu>
			<RunReviewRecordsDialog
				entries={reviews}
				onOpenChange={setReviewsOpen}
				open={reviewsOpen}
				runName={runName}
			/>
		</>
	);
}
