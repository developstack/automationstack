import type { UseNavigateResult } from "@tanstack/react-router";
import { useCallback } from "react";

import {
	DEFAULT_REPORT_SCOPE,
	type ReportPersonKey,
	type ReportScope,
	type ReportsSearch,
	withReportPerson,
} from "@/components/reports/reports-search";

type ReportListNavigate = UseNavigateResult<"/projects/$projectId/reports/">;

type DateKey = "from" | "to";

function useDateSetter(navigate: ReportListNavigate, key: DateKey) {
	return useCallback(
		(value: string | undefined) => {
			navigate({
				search: (prev: ReportsSearch) => ({
					...prev,
					[key]: value,
					page: undefined,
				}),
			});
		},
		[key, navigate]
	);
}

function usePersonSetter(navigate: ReportListNavigate, key: ReportPersonKey) {
	return useCallback(
		(id: string | undefined) => {
			navigate({
				search: (prev: ReportsSearch) => withReportPerson(prev, key, id),
			});
		},
		[key, navigate]
	);
}

/** 默认范围不写进地址。 */
function useScopeSetter(navigate: ReportListNavigate) {
	return useCallback(
		(scope: ReportScope) => {
			navigate({
				search: (prev: ReportsSearch) => ({
					...prev,
					page: undefined,
					scope: scope === DEFAULT_REPORT_SCOPE ? undefined : scope,
				}),
			});
		},
		[navigate]
	);
}

/** 修改筛选条件时回到第一页。关键词在输入时更新，所以替换历史记录。 */
export function useReportListFilters(navigate: ReportListNavigate) {
	const setKeyword = useCallback(
		(keyword: string) => {
			const kw = keyword === "" ? undefined : keyword;
			navigate({
				replace: true,
				search: (prev: ReportsSearch) =>
					prev.kw === kw ? prev : { ...prev, kw, page: undefined },
			});
		},
		[navigate]
	);
	const setPage = useCallback(
		(page: number) => {
			navigate({
				search: (prev: ReportsSearch) => ({
					...prev,
					page: page === 1 ? undefined : page,
				}),
			});
		},
		[navigate]
	);
	return {
		setCreator: usePersonSetter(navigate, "creator"),
		setExecutor: usePersonSetter(navigate, "executor"),
		setFrom: useDateSetter(navigate, "from"),
		setKeyword,
		setPage,
		setScope: useScopeSetter(navigate),
		setSubmitter: usePersonSetter(navigate, "submitter"),
		setTo: useDateSetter(navigate, "to"),
	};
}
