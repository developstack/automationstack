import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MediaGallery } from "@/components/media/media-gallery";
import type { MediaItem } from "@/components/media/media-item";

function items(count: number): MediaItem[] {
	return Array.from({ length: count }, (_, index) => ({
		id: `i${index + 1}`,
		kind: "image",
		name: `预期截图 ${index + 1}`,
		url: `blob:shot-${index + 1}`,
	}));
}

function renderGallery(count: number, trailing?: string) {
	return render(
		<MediaGallery
			items={items(count)}
			label="第 1 步预期截图"
			titlePrefix="第 1 步 · 预期截图"
		>
			{trailing === undefined ? null : (
				<li>
					<button type="button">{trailing}</button>
				</li>
			)}
		</MediaGallery>
	);
}

const strip = () => screen.getByRole("list", { name: "第 1 步预期截图" });

describe("MediaGallery：缩略图条和这一组的大图浏览", () => {
	it("takes no space when the group is empty", () => {
		const { container } = renderGallery(0);
		expect(container.innerHTML).toBe("");
	});

	it("keeps the trailing items when the group is empty", () => {
		renderGallery(0, "添加");
		expect(within(strip()).getByRole("button", { name: "添加" })).toBeTruthy();
	});

	it.each([
		[1, ["查看预期截图 1"]],
		[6, Array.from({ length: 6 }, (_, index) => `查看预期截图 ${index + 1}`)],
		[
			8,
			[
				...Array.from({ length: 6 }, (_, index) => `查看预期截图 ${index + 1}`),
				"查看另外 2 个",
			],
		],
	])("with %i items shows at most 6 thumbnails, then +N", (count, names) => {
		renderGallery(count);
		const buttons = within(strip()).getAllByRole("button");
		expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual(
			names
		);
	});

	it.each([
		["查看预期截图 2", "2 / 8"],
		["查看另外 2 个", "7 / 8"],
	])("clicking %s opens the lightbox at %s", (name, position) => {
		renderGallery(8);
		fireEvent.click(screen.getByRole("button", { name }));
		expect(
			screen.getByRole("heading", { name: "第 1 步 · 预期截图" })
		).toBeTruthy();
		expect(screen.getByText(position)).toBeTruthy();
	});

	it("shows +N as text", () => {
		renderGallery(12);
		expect(
			screen.getByRole("button", { name: "查看另外 6 个" }).textContent
		).toBe("+6");
	});
});

describe("MediaGallery：调整顺序", () => {
	const names = () =>
		within(strip())
			.getAllByRole("button")
			.map((button) => button.getAttribute("aria-label"));

	function renderSortable(list: MediaItem[]) {
		const onMove = vi.fn();
		render(
			<MediaGallery
				items={list}
				label="第 1 步预期截图"
				onMove={onMove}
				titlePrefix="第 1 步 · 预期截图"
			/>
		);
		return onMove;
	}
	const press = (name: string, key: string, altKey = true) =>
		fireEvent.keyDown(within(strip()).getByRole("button", { name }), {
			altKey,
			key,
		});

	it("可以排序时显示全部缩略图，不收起为 +N", () => {
		renderSortable(items(8));
		expect(names()).toHaveLength(8);
	});

	it("Alt 加方向键把图片移到前一张或后一张的位置，在两端不移动", () => {
		const onMove = renderSortable(items(3));
		press("查看预期截图 2", "ArrowLeft");
		press("查看预期截图 2", "ArrowRight");
		press("查看预期截图 1", "ArrowLeft");
		press("查看预期截图 3", "ArrowRight");
		press("查看预期截图 2", "ArrowRight", false);
		expect(onMove.mock.calls).toEqual([
			["i2", "i1"],
			["i2", "i3"],
		]);
	});

	it("上传中的图片不能移动，也不是落点", () => {
		const [first, second, third] = items(3) as [
			MediaItem,
			MediaItem,
			MediaItem,
		];
		const onMove = renderSortable([
			first,
			{ ...second, status: "uploading" },
			third,
		]);
		press("查看预期截图 2（上传中）", "ArrowLeft");
		press("查看预期截图 1", "ArrowRight");
		expect(onMove.mock.calls).toEqual([["i1", "i3"]]);
	});
});
