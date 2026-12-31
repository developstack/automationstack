import type { ProjectListItem } from "@automationstack/db/repositories/projects-repository";
import { describe, expect, it } from "vitest";

import {
	PROJECT_PAGE_SIZE,
	projectPage,
	projectsSearchSchema,
} from "@/components/projects/project-search";

function project(
	id: string,
	overrides: Partial<ProjectListItem> = {}
): ProjectListItem {
	return {
		caseCount: 0,
		createdAt: new Date(0),
		createdBy: null,
		createdByAvatarId: null,
		createdByUsername: null,
		description: null,
		id,
		memberCount: 0,
		myUntestedCount: 0,
		name: id,
		updatedAt: new Date(0),
		...overrides,
	};
}

describe("projectPage：搜索", () => {
	const projects = [
		project("Order"),
		project("b", { description: "支付 order 流程" }),
		project("c", { createdByUsername: "alice" }),
	];

	it.each([
		["名称和描述，不区分大小写", "ORDER", ["Order", "b"]],
		["创建人", " alice ", ["c"]],
		["空格等于没有关键词", "  ", ["Order", "b", "c"]],
		["没有结果", "zzz", []],
	])("%s", (_name, kw, ids) => {
		const result = projectPage(projects, { kw });
		expect(result.items.map((item) => item.id)).toEqual(ids);
		expect(result.total).toBe(ids.length);
	});
});

describe("projectPage：分页", () => {
	const projects = Array.from({ length: PROJECT_PAGE_SIZE + 1 }, (_, index) =>
		project(`p${index}`)
	);

	it.each([
		["默认第 1 页", undefined, 1, PROJECT_PAGE_SIZE],
		["第 2 页", 2, 2, 1],
		["页码太大时显示最后一页", 99, 2, 1],
	])("%s", (_name, page, shownPage, count) => {
		const result = projectPage(projects, { page });
		expect(result.page).toBe(shownPage);
		expect(result.items).toHaveLength(count);
	});
});

it("地址中不合法的值被忽略", () => {
	expect(projectsSearchSchema.parse({ kw: 1, page: 0 })).toEqual({});
});
