import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";

import { ProjectList } from "@/components/projects/project-list";
import {
	type ProjectsSearch,
	projectsSearchSchema,
} from "@/components/projects/project-search";
import { ProjectsPending } from "@/components/projects/projects-pending";
import { ProjectsShell } from "@/components/projects/projects-shell";

export const Route = createFileRoute("/projects/")({
	component: ProjectsPage,
	head: () => ({ meta: [{ title: "项目列表 · 测试用例平台" }] }),
	loader: ({ context }) =>
		context.queryClient.ensureQueryData(
			context.orpc.projects.list.queryOptions()
		),
	pendingComponent: ProjectsPending,
	validateSearch: projectsSearchSchema,
});

function ProjectsPage() {
	const search = Route.useSearch();
	const navigate = useNavigate({ from: "/projects/" });
	// 关键词在输入时更新，所以替换历史记录。关键词改变时回到第一页。
	const setKeyword = useCallback(
		(keyword: string) => {
			const kw = keyword === "" ? undefined : keyword;
			navigate({
				replace: true,
				search: (prev: ProjectsSearch) =>
					prev.kw === kw ? prev : { kw, page: undefined },
			});
		},
		[navigate]
	);
	const setPage = useCallback(
		(page: number) => {
			navigate({
				search: (prev: ProjectsSearch) => ({
					...prev,
					page: page === 1 ? undefined : page,
				}),
			});
		},
		[navigate]
	);

	return (
		<ProjectsShell phase="ready">
			<ProjectList
				onKeywordChange={setKeyword}
				onPageChange={setPage}
				search={search}
			/>
		</ProjectsShell>
	);
}
