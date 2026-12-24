import type { SubmittedReportItem } from "@automationstack/db/repositories/test-run-report-list-repository";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@automationstack/ui/components/table";
import { cn } from "@automationstack/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { formatDateTime } from "@/components/cases/case-meta";
import {
	REPORT_COLUMNS,
	submitterLabel,
} from "@/components/reports/report-list-meta";
import { RunDescriptionTip } from "@/components/test-runs/run-description-tip";
import { formatPassRate } from "@/components/test-runs/test-run-rates";

/** 创建人的账号已删除，或没有执行记录。 */
const UNKNOWN_PERSON = "—";

const NUM_CLASS = "whitespace-nowrap tabular-nums";

function ReportRow({ item }: { item: SubmittedReportItem }) {
	const { counts, run } = item;
	return (
		<TableRow>
			<TableCell>
				<div className="flex items-center gap-1">
					<Link
						className="text-left font-medium hover:underline"
						params={{ projectId: run.projectId, runId: run.id }}
						to="/projects/$projectId/reports/$runId"
					>
						{run.name}
					</Link>
					<RunDescriptionTip description={run.description} runName={run.name} />
				</div>
			</TableCell>
			<TableCell className={cn(NUM_CLASS, "text-muted-foreground")}>
				{run.submittedAt === null ? "—" : formatDateTime(run.submittedAt)}
			</TableCell>
			<TableCell className="text-muted-foreground">
				{item.createdByName ?? UNKNOWN_PERSON}
			</TableCell>
			<TableCell className="text-muted-foreground">
				{item.executorNames.join("、") || UNKNOWN_PERSON}
			</TableCell>
			<TableCell className="text-muted-foreground">
				{submitterLabel(run.submittedBy, item.submittedByName)}
			</TableCell>
			<TableCell className={NUM_CLASS}>{counts.total}</TableCell>
			<TableCell className={NUM_CLASS}>{formatPassRate(counts)}</TableCell>
			<TableCell className={NUM_CLASS}>{counts.failed}</TableCell>
			<TableCell className={NUM_CLASS}>{counts.blocked}</TableCell>
		</TableRow>
	);
}

/** 已提交的测试报告。点击名称打开报告。 */
export function ReportTable({ items }: { items: SubmittedReportItem[] }) {
	return (
		<Table>
			<TableHeader>
				<TableRow>
					{REPORT_COLUMNS.map((column) => (
						<TableHead className={column.width} key={column.label}>
							{column.label}
						</TableHead>
					))}
				</TableRow>
			</TableHeader>
			<TableBody>
				{items.map((item) => (
					<ReportRow item={item} key={item.run.id} />
				))}
			</TableBody>
		</Table>
	);
}
