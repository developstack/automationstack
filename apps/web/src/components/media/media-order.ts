/** 把 item 移到 over 的位置，其他条目依次移动。位置不变或找不到条目时返回原来的列表。 */
export function moveItem(
	items: readonly string[],
	item: string,
	over: string
): readonly string[] {
	const from = items.indexOf(item);
	const to = items.indexOf(over);
	if (from === -1 || to === -1 || from === to) {
		return items;
	}
	const next = items.filter((_, index) => index !== from);
	next.splice(to, 0, item);
	return next;
}
