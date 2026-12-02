import { TEST_RUN_PAGE_SIZE } from "@automationstack/db/repositories/test-run-list-constants";
import type { TestRunStatus } from "@automationstack/db/schema/test-runs";
import type { UseNavigateResult } from "@tanstack/react-router";
import { useCallback } from "react";

type ListNavigate = UseNavigateResult<"/projects/$projectId/test-runs/">;

export function useTestRunListFilters(navigate: ListNavigate) {
	const setStatus = useCallback(
		(status: TestRunStatus | undefined) => {
			navigate({
				search: (prev) => ({ ...prev, runPage: undefined, runStatus: status }),
			});
		},
		[navigate]
	);

	const setKeyword = useCallback(
		(keyword: string) => {
			const runKeyword = keyword === "" ? undefined : keyword;
			navigate({
				replace: true,
				search: (prev) =>
					prev.runKeyword === runKeyword
						? prev
						: { ...prev, runKeyword, runPage: undefined },
			});
		},
		[navigate]
	);

	const setPage = useCallback(
		(page: number) => {
			navigate({
				search: (prev) => ({
					...prev,
					runPage: page === 1 ? undefined : page,
				}),
			});
		},
		[navigate]
	);

	/** 改变每页条数后回到第 1 页。默认值不写进地址。 */
	const setPageSize = useCallback(
		(pageSize: number) => {
			navigate({
				search: (prev) => ({
					...prev,
					runPage: undefined,
					runPageSize: pageSize === TEST_RUN_PAGE_SIZE ? undefined : pageSize,
				}),
			});
		},
		[navigate]
	);

	return { setKeyword, setPage, setPageSize, setStatus };
}
