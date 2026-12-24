import type { SubmittedReportPage } from "@automationstack/db/repositories/test-run-report-list-repository";
import { useMemo } from "react";

import { ReportDateFilter } from "@/components/reports/report-date-filter";
import { ReportPersonFilter } from "@/components/reports/report-person-filter";
import {
	peopleOptions,
	submitterOptions,
} from "@/components/reports/report-person-options";
import { ReportScopeFilter } from "@/components/reports/report-scope-filter";
import {
	type ReportsSearch,
	reportScopeOf,
} from "@/components/reports/reports-search";
import type { useReportListFilters } from "@/components/reports/use-report-list-filters";
import { KeywordFilter } from "@/components/test-runs/keyword-filter";

/** 三个按人筛选的选项。 */
export type ReportPeople = Pick<
	SubmittedReportPage,
	"creators" | "executors" | "submitters"
>;

interface ReportListToolbarProps {
	filters: ReturnType<typeof useReportListFilters>;
	people: ReportPeople;
	search: ReportsSearch;
}

function usePeopleOptions(people: ReportPeople) {
	return useMemo(
		() => ({
			creators: peopleOptions(people.creators),
			executors: peopleOptions(people.executors),
			submitters: submitterOptions(people.submitters),
		}),
		[people]
	);
}

export function ReportListToolbar({
	filters,
	people,
	search,
}: ReportListToolbarProps) {
	const options = usePeopleOptions(people);
	return (
		<div className="flex flex-wrap items-center gap-2">
			<KeywordFilter
				keyword={search.kw ?? ""}
				label="搜索测试报告名称"
				onChange={filters.setKeyword}
			/>
			<ReportScopeFilter
				onChange={filters.setScope}
				scope={reportScopeOf(search)}
			/>
			<ReportPersonFilter
				onChange={filters.setCreator}
				people={options.creators}
				personRole="创建人"
				selected={search.creator}
			/>
			<ReportPersonFilter
				onChange={filters.setExecutor}
				people={options.executors}
				personRole="执行人"
				selected={search.executor}
			/>
			<ReportPersonFilter
				onChange={filters.setSubmitter}
				people={options.submitters}
				personRole="提交人"
				selected={search.submitter}
			/>
			<ReportDateFilter
				from={search.from}
				onFromChange={filters.setFrom}
				onToChange={filters.setTo}
				to={search.to}
			/>
		</div>
	);
}
