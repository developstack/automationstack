/* 列表分页的页码计算。网页端也导入这个文件，所以这里不能导入 drizzle-orm 或数据表。 */

/** 页码限制在 1 到最后一页之间。地址中的页码可能已经超过结果的页数。 */
export function clampPage(
	page: number | undefined,
	total: number,
	pageSize: number
): number {
	const lastPage = Math.max(Math.ceil(total / pageSize), 1);
	return Math.min(Math.max(page ?? 1, 1), lastPage);
}
