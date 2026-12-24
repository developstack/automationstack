import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@automationstack/ui/components/empty";
import { FileTextIcon } from "lucide-react";

import {
	isFilteredReportSearch,
	REPORT_SCOPE_LABELS,
	type ReportScope,
	type ReportsSearch,
	reportScopeOf,
} from "@/components/reports/reports-search";

/** 列表为空的情况：有筛选条件、范围内没有报告、项目还没有提交的报告（none）。 */
type EmptyKind = "filtered" | "none" | Exclude<ReportScope, "all">;

const SHOW_ALL_HINT = `在范围筛选中选「${REPORT_SCOPE_LABELS.all}」，查看其他人的测试报告。`;

const EMPTY_TEXTS: Record<EmptyKind, { hint: string; title: string }> = {
	created: { hint: SHOW_ALL_HINT, title: "没有你创建的测试报告" },
	executed: { hint: SHOW_ALL_HINT, title: "没有你执行的测试报告" },
	filtered: {
		hint: `换个关键词、人员或日期，或把范围改为「${REPORT_SCOPE_LABELS.all}」看看。`,
		title: "没有符合条件的测试报告",
	},
	none: {
		hint: "测试任务完成后，在报告页点击「提交报告」，或者等系统自动提交。提交的报告显示在这里。",
		title: "还没有提交的测试报告",
	},
	related: {
		hint: `这里默认只显示你执行的和你创建的测试任务的报告。${SHOW_ALL_HINT}`,
		title: "没有与你相关的测试报告",
	},
};

function emptyKind(search: ReportsSearch): EmptyKind {
	if (isFilteredReportSearch(search)) {
		return "filtered";
	}
	const scope = reportScopeOf(search);
	return scope === "all" ? "none" : scope;
}

export function ReportListEmpty({ search }: { search: ReportsSearch }) {
	const { hint, title } = EMPTY_TEXTS[emptyKind(search)];
	return (
		<Empty>
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<FileTextIcon aria-hidden="true" />
				</EmptyMedia>
				<EmptyTitle>{title}</EmptyTitle>
				<EmptyDescription>{hint}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}
