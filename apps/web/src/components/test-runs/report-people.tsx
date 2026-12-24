import type { TestRunReportView } from "@/components/test-runs/report-meta";

/** 报告对应的测试任务的创建人和执行人。 */
export function ReportPeople({
	report,
}: {
	report: Pick<TestRunReportView, "createdByName" | "executorNames">;
}) {
	return (
		<dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
			<div className="flex gap-2">
				<dt className="text-muted-foreground">创建人</dt>
				<dd>{report.createdByName ?? "—"}</dd>
			</div>
			<div className="flex gap-2">
				<dt className="text-muted-foreground">执行人</dt>
				<dd>{report.executorNames.join("、") || "—"}</dd>
			</div>
		</dl>
	);
}
