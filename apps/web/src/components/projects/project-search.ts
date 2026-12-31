import type { ProjectListItem } from "@automationstack/db/repositories/projects-repository";
import { z } from "zod";

import { pageCount } from "@/components/interaction/list-pagination";

/** 每页的项目数。12 可以被 2、3、4 列整除，所以最后一行不缺卡片。 */
export const PROJECT_PAGE_SIZE = 12;

/* 地址中的值不合法时忽略它，不显示错误页。 */
export const projectsSearchSchema = z.object({
	kw: z.string().optional().catch(undefined),
	page: z.number().int().min(1).optional().catch(undefined),
});

export type ProjectsSearch = z.infer<typeof projectsSearchSchema>;

function matches(project: ProjectListItem, keyword: string): boolean {
	return [project.name, project.description, project.createdByUsername].some(
		(text) => text?.toLowerCase().includes(keyword) === true
	);
}

export interface ProjectPage {
	items: ProjectListItem[];
	page: number;
	total: number;
}

/**
 * 按名称、描述和创建人搜索，再取出一页。项目列表已经全部加载（项目切换菜单也使用它），
 * 所以在浏览器中筛选。页码超出范围时显示最后一页。
 */
export function projectPage(
	projects: readonly ProjectListItem[],
	search: ProjectsSearch
): ProjectPage {
	const keyword = (search.kw ?? "").trim().toLowerCase();
	const found =
		keyword === ""
			? projects
			: projects.filter((project) => matches(project, keyword));
	const page = Math.min(
		search.page ?? 1,
		pageCount(found.length, PROJECT_PAGE_SIZE)
	);
	const start = (page - 1) * PROJECT_PAGE_SIZE;
	return {
		items: found.slice(start, start + PROJECT_PAGE_SIZE),
		page,
		total: found.length,
	};
}
