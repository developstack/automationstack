import { REPORT_PAGE_SIZE } from "@automationstack/db/repositories/test-run-report-list-constants";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getRouteApi, useNavigate } from "@tanstack/react-router";

import { CaseListError } from "@/components/cases/case-list-error";
import { ListPagination } from "@/components/interaction/list-pagination";
import { PageHeader } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { WORKSPACE_VIEW_LABELS } from "@/components/layout/workspace-path";
import { ReportListEmpty } from "@/components/reports/report-list-empty";
import {
	ReportListToolbar,
	type ReportPeople,
} from "@/components/reports/report-list-toolbar";
import { ReportTable } from "@/components/reports/report-table";
import { reportListInput } from "@/components/reports/reports-search";
import { useReportListFilters } from "@/components/reports/use-report-list-filters";
import { orpc } from "@/utils/orpc";

const routeApi = getRouteApi("/projects/$projectId/reports/");

export const REPORT_LIST_MAIN =
	"flex min-h-0 flex-col gap-3 overflow-y-auto p-4";

const NO_PEOPLE: ReportPeople = { creators: [], executors: [], submitters: [] };

/** 已提交的测试报告列表：默认只显示与当前用户有关的。按范围、名称、创建人、执行人、提交人和提交日期筛选，每页 20 份。 */
export function ReportListView({ projectId }: { projectId: string }) {
	const search = routeApi.useSearch();
	const navigate = useNavigate({ from: "/projects/$projectId/reports/" });
	const filters = useReportListFilters(navigate);
	const query = useQuery(
		orpc.testRuns.submittedReports.queryOptions({
			input: reportListInput(projectId, search),
			placeholderData: keepPreviousData,
		})
	);
	const { data } = query;

	return (
		<PageTransition className={REPORT_LIST_MAIN} phase="ready">
			<PageHeader title={WORKSPACE_VIEW_LABELS.reports} />
			<ReportListToolbar
				filters={filters}
				people={data ?? NO_PEOPLE}
				search={search}
			/>
			{query.isError && data === undefined ? (
				<CaseListError query={query} title="测试报告列表加载失败" />
			) : null}
			{data === undefined ? null : (
				<>
					{data.items.length === 0 ? (
						<ReportListEmpty search={search} />
					) : (
						<ReportTable items={data.items} />
					)}
					<ReportListFooter
						onPageChange={filters.setPage}
						page={data.page}
						stale={query.isPlaceholderData}
						total={data.total}
					/>
				</>
			)}
		</PageTransition>
	);
}

interface ReportListFooterProps {
	onPageChange: (page: number) => void;
	page: number;
	/** 显示的是上一次的结果，新结果还在加载。 */
	stale: boolean;
	total: number;
}

/** 列表底部：报告的份数和分页。 */
function ReportListFooter({
	onPageChange,
	page,
	stale,
	total,
}: ReportListFooterProps) {
	return (
		<div className="flex items-center justify-between gap-2">
			<p
				aria-busy={stale}
				className="text-muted-foreground text-xs"
				role="status"
			>
				共 <span className="numeric text-foreground">{total}</span> 份
			</p>
			<ListPagination
				label="测试报告分页"
				onPageChange={onPageChange}
				page={page}
				pageSize={REPORT_PAGE_SIZE}
				total={total}
			/>
		</div>
	);
}
