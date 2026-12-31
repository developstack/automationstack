import type { ProjectListItem } from "@automationstack/db/repositories/projects-repository";
import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ProjectCards } from "@/components/projects/project-cards";
import { ProjectListSkeleton } from "@/components/projects/project-list-skeleton";
import {
	hoverTooltipText,
	markTruncated,
	renderRoutes,
} from "@/test-dom-fixtures";

const LONG_NAME = "一个名称很长很长很长很长很长很长很长很长很长很长的项目";
const LONG_DESCRIPTION = "描述".repeat(200);
const MY_UNTESTED = /待我测试/;
const MENU = { name: `项目「${LONG_NAME}」操作` };

const PROJECT: ProjectListItem = {
	caseCount: 128,
	createdAt: new Date("2026-10-01T04:00:00Z"),
	createdBy: "u1",
	createdByAvatarId: null,
	createdByUsername: "alice",
	description: LONG_DESCRIPTION,
	id: "p1",
	memberCount: 5,
	myUntestedCount: 0,
	name: LONG_NAME,
	updatedAt: new Date("2026-11-02T04:00:00Z"),
};

async function renderCard(
	overrides: Partial<ProjectListItem> = {},
	canManage = true
) {
	renderRoutes({
		initialPath: "/",
		routes: {
			"/": () => (
				<>
					<ProjectCards
						canManage={canManage}
						onDelete={vi.fn()}
						onEdit={vi.fn()}
						projects={[{ ...PROJECT, ...overrides }]}
					/>
					<ProjectListSkeleton />
				</>
			),
		},
	});
	const link = await screen.findByRole("link", { name: LONG_NAME });
	const card = link.closest<HTMLElement>("[data-slot='card']");
	if (card === null) {
		throw new Error("链接不在卡片中");
	}
	return { card, link };
}

describe("ProjectCards", () => {
	it("显示创建人、创建和更新日期、用例数和成员数", async () => {
		const { card } = await renderCard();
		for (const text of [
			"alice",
			"创建于 2026/10/01",
			"更新于 2026/11/02",
			"128 条用例",
			"5 名成员",
		]) {
			expect(card.textContent).toContain(text);
		}
	});

	it("没有创建人的项目显示「创建人未知」", async () => {
		const { card } = await renderCard({ createdByUsername: null });
		expect(within(card).getByText("创建人未知")).toBeDefined();
	});

	it.each([
		[0, null],
		[5, "/projects/p1/test-runs?runScope=assigned"],
	])("待我测试 %i 条：链接是 %s", async (myUntestedCount, href) => {
		const { card } = await renderCard({ myUntestedCount });
		const link = within(card).queryByRole("link", { name: MY_UNTESTED });
		expect(link?.getAttribute("href") ?? null).toBe(href);
	});

	it("骨架屏与卡片使用相同的网格", async () => {
		const { card } = await renderCard();
		const skeletonCard = screen
			.getByRole("status")
			.querySelector("[data-slot='card']");
		expect(skeletonCard?.parentElement?.className).toBe(
			card.parentElement?.className
		);
	});

	it("项目名只占一行，被截断时用 Tooltip 显示完整名称；描述最多两行", async () => {
		const { link } = await renderCard();
		const name = within(link).getByText(LONG_NAME);

		expect(name.classList.contains("truncate")).toBe(true);
		markTruncated(name);
		expect(await hoverTooltipText(name)).toBe(LONG_NAME);
		expect(
			screen.getByText(LONG_DESCRIPTION).classList.contains("line-clamp-2")
		).toBe(true);
	});

	it.each([
		["能管理项目：显示操作菜单", true],
		["不能管理项目：不显示操作菜单", false],
	])("%s", async (_name, canManage) => {
		await renderCard({}, canManage);
		expect(screen.queryByRole("button", MENU) !== null).toBe(canManage);
	});
});
