import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { ListPagination } from "@/components/interaction/list-pagination";

const OPTIONS = [10, 20, 50] as const;

function renderPagination(props: {
	onPageSizeChange?: (pageSize: number) => void;
	page?: number;
	total: number;
}) {
	const onPageChange = vi.fn();
	const { container } = render(
		<ListPagination
			label="测试分页"
			onPageChange={onPageChange}
			onPageSizeChange={props.onPageSizeChange}
			page={props.page ?? 1}
			pageSize={20}
			pageSizeOptions={OPTIONS}
			total={props.total}
		/>
	);
	return { container, onPageChange };
}

it("显示页码，当前页标为 aria-current，点击页码换到这一页", () => {
	const { onPageChange } = renderPagination({ page: 2, total: 100 });
	expect(screen.getByRole("navigation", { name: "测试分页" })).toBeTruthy();
	expect(
		screen.getByRole("button", { name: "第 2 页" }).getAttribute("aria-current")
	).toBe("page");
	fireEvent.click(screen.getByRole("button", { name: "第 5 页" }));
	expect(onPageChange).toHaveBeenCalledWith(5);
});

it("在第一页时「上一页」不换页，「下一页」换到第 2 页", () => {
	const { onPageChange } = renderPagination({ total: 100 });
	const previous = screen.getByRole("button", { name: "上一页" });
	expect(previous.getAttribute("aria-disabled")).toBe("true");
	fireEvent.click(previous);
	expect(onPageChange).not.toHaveBeenCalled();
	fireEvent.click(screen.getByRole("button", { name: "下一页" }));
	expect(onPageChange).toHaveBeenCalledWith(2);
});

it.each([
	{
		name: "只有 1 页、没有每页条数",
		onSize: undefined,
		pages: false,
		size: false,
		total: 20,
	},
	{
		name: "只有 1 页、结果不比最小的每页条数多",
		onSize: vi.fn(),
		pages: false,
		size: false,
		total: 10,
	},
	{
		name: "只有 1 页、结果比最小的每页条数多",
		onSize: vi.fn(),
		pages: false,
		size: true,
		total: 15,
	},
	{
		name: "有多页、没有每页条数",
		onSize: undefined,
		pages: true,
		size: false,
		total: 100,
	},
	{
		name: "有多页、有每页条数",
		onSize: vi.fn(),
		pages: true,
		size: true,
		total: 100,
	},
])("$name：每页条数 $size，页码 $pages", ({ onSize, pages, size, total }) => {
	const { container } = renderPagination({ onPageSizeChange: onSize, total });
	expect(
		screen.queryByRole("combobox", { name: "每页显示的条数" }) !== null
	).toBe(size);
	expect(screen.queryByRole("navigation") !== null).toBe(pages);
	expect(container.childElementCount).toBe(size || pages ? 1 : 0);
});
