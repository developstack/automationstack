/** 页码条中的一项：页码，或省略号。 */
export type PageItem = number | "ellipsis-start" | "ellipsis-end";

/** 当前页两侧各显示几个页码。 */
const SIBLINGS = 1;
/**
 * 页码条最多的项目数：第一页、最后一页、当前页、两侧各一页和两个省略号。
 * 页数不超过这个值时显示全部页码。
 */
const MAX_ITEMS = 7;
/** 当前页靠近一端时，那一端连续显示的页码数：最多的项目数减去另一端的页码和省略号。 */
const EDGE_LENGTH = 5;

function range(from: number, to: number): number[] {
	return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

/**
 * 页码条显示的项目。总是显示第一页和最后一页，以及当前页和两侧的页码。
 * 省略号只代替两个或更多页码，所以项目的数量不变，换页时页码条不跳动。
 */
export function pageItems(page: number, count: number): PageItem[] {
	if (count <= MAX_ITEMS) {
		return range(1, count);
	}
	// 当前页靠近两端时，那一端显示连续的页码，不显示省略号。
	if (page <= EDGE_LENGTH - SIBLINGS) {
		return [...range(1, EDGE_LENGTH), "ellipsis-end", count];
	}
	if (page >= count - EDGE_LENGTH + SIBLINGS + 1) {
		return [1, "ellipsis-start", ...range(count - EDGE_LENGTH + 1, count)];
	}
	return [
		1,
		"ellipsis-start",
		...range(page - SIBLINGS, page + SIBLINGS),
		"ellipsis-end",
		count,
	];
}
