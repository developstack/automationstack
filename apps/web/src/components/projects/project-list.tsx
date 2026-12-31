import {
	canAdministerProject,
	canCreateProject,
} from "@automationstack/api/lib/project-access";
import type { Project } from "@automationstack/db/schema/projects";
import { Button } from "@automationstack/ui/components/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";
import { useCallback, useState } from "react";

import { useSession } from "@/components/auth/use-session";
import { ListPagination } from "@/components/interaction/list-pagination";
import { DeleteProjectDialog } from "@/components/projects/delete-project-dialog";
import { PROJECT_TOOLBAR } from "@/components/projects/project-card-layout";
import { ProjectCards } from "@/components/projects/project-cards";
import { ProjectFormDialog } from "@/components/projects/project-form-dialog";
import {
	PROJECT_PAGE_SIZE,
	type ProjectsSearch,
	projectPage,
} from "@/components/projects/project-search";
import { ProjectsEmpty } from "@/components/projects/projects-empty";
import { KeywordFilter } from "@/components/test-runs/keyword-filter";
import { orpc } from "@/utils/orpc";

type ProjectDialogState =
	| { kind: "create" }
	| { kind: "delete"; project: Project }
	| { kind: "edit"; project: Project }
	| null;

function useProjectDialogState() {
	const [dialog, setDialog] = useState<ProjectDialogState>(null);
	const close = useCallback(() => setDialog(null), []);
	const create = useCallback(() => setDialog({ kind: "create" }), []);
	const edit = useCallback(
		(project: Project) => setDialog({ kind: "edit", project }),
		[]
	);
	const remove = useCallback(
		(project: Project) => setDialog({ kind: "delete", project }),
		[]
	);
	return { close, create, dialog, edit, remove };
}

interface ProjectToolbarProps {
	canCreate: boolean;
	hasProjects: boolean;
	keyword: string;
	onCreate: () => void;
	onKeywordChange: (keyword: string) => void;
}

function ProjectToolbar({
	canCreate,
	hasProjects,
	keyword,
	onCreate,
	onKeywordChange,
}: ProjectToolbarProps) {
	return (
		<div className={PROJECT_TOOLBAR}>
			{hasProjects ? (
				<KeywordFilter
					keyword={keyword}
					label="搜索项目名称、描述或创建人"
					onChange={onKeywordChange}
				/>
			) : null}
			{canCreate ? (
				<Button className="ms-auto" onClick={onCreate}>
					<PlusIcon data-icon="inline-start" />
					新建项目
				</Button>
			) : null}
		</div>
	);
}

interface ProjectListFooterProps {
	onPageChange: (page: number) => void;
	page: number;
	total: number;
}

function ProjectListFooter({
	onPageChange,
	page,
	total,
}: ProjectListFooterProps) {
	return (
		<div className="flex items-center justify-between gap-2">
			<p className="text-muted-foreground text-xs" role="status">
				共 <span className="numeric text-foreground">{total}</span> 个项目
			</p>
			<ListPagination
				label="项目分页"
				onPageChange={onPageChange}
				page={page}
				pageSize={PROJECT_PAGE_SIZE}
				total={total}
			/>
		</div>
	);
}

interface ProjectDialogsProps {
	dialog: ProjectDialogState;
	onClose: () => void;
}

function ProjectDialogs({ dialog, onClose }: ProjectDialogsProps) {
	return (
		<>
			<ProjectFormDialog
				onClose={onClose}
				open={dialog?.kind === "create" || dialog?.kind === "edit"}
				project={dialog?.kind === "edit" ? dialog.project : null}
			/>
			<DeleteProjectDialog
				onClose={onClose}
				project={dialog?.kind === "delete" ? dialog.project : null}
			/>
		</>
	);
}

interface ProjectListProps {
	onKeywordChange: (keyword: string) => void;
	onPageChange: (page: number) => void;
	search: ProjectsSearch;
}

export function ProjectList({
	onKeywordChange,
	onPageChange,
	search,
}: ProjectListProps) {
	const projectsQuery = useSuspenseQuery(
		// 「待我测试」的数量会随测试任务改变，所以每次打开页面都刷新
		orpc.projects.list.queryOptions({ staleTime: 0 })
	);
	const { close, create, dialog, edit, remove } = useProjectDialogState();
	const { user } = useSession();
	// 普通用户不能新建、编辑和删除项目，所以不显示这些按钮。服务端也检查。
	const canCreate = user !== null && canCreateProject(user.role);
	const canManage =
		user !== null && canAdministerProject({ platformRole: user.role });
	const hasProjects = projectsQuery.data.length > 0;
	const { items, page, total } = projectPage(projectsQuery.data, search);

	return (
		<section className="flex flex-col gap-4">
			{/* 顶部的路径已经显示「项目」，标题只提供给屏幕阅读器 */}
			<h1 className="sr-only">项目</h1>
			<ProjectToolbar
				canCreate={canCreate}
				hasProjects={hasProjects}
				keyword={search.kw ?? ""}
				onCreate={create}
				onKeywordChange={onKeywordChange}
			/>
			{items.length === 0 ? (
				<ProjectsEmpty canCreate={canCreate} filtered={hasProjects} />
			) : (
				<ProjectCards
					canManage={canManage}
					onDelete={remove}
					onEdit={edit}
					projects={items}
				/>
			)}
			{hasProjects ? (
				<ProjectListFooter
					onPageChange={onPageChange}
					page={page}
					total={total}
				/>
			) : null}
			<ProjectDialogs dialog={dialog} onClose={close} />
		</section>
	);
}
