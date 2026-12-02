import { PageHeader } from "@/components/layout/page-header";
import { WORKSPACE_VIEW_LABELS } from "@/components/layout/workspace-path";
import { REPORT_COLUMNS } from "@/components/reports/report-list-meta";
import {
	TableSkeleton,
	type TableSkeletonColumn,
} from "@/components/skeletons/table-skeleton";
import { ToolbarSkeleton } from "@/components/skeletons/toolbar-skeleton";

/* 表格中没有固定宽度的列占剩余的宽度；有固定宽度的列不缩小。 */
const REPORT_SKELETON_COLUMNS: readonly TableSkeletonColumn[] =
	REPORT_COLUMNS.map((column) => ({
		head: column.skeletonHead,
		label: column.label,
		value: column.skeletonValue,
		width: column.width === "" ? "flex-1" : `${column.width} shrink-0`,
	}));

export function ReportListPageSkeleton() {
	return (
		<>
			<PageHeader title={WORKSPACE_VIEW_LABELS.reports} />
			<ToolbarSkeleton endGap="gap-3" startWrap={true} />
			<TableSkeleton
				columns={REPORT_SKELETON_COLUMNS}
				label="测试报告列表加载中"
				rows={5}
			/>
		</>
	);
}
