/*
 * 项目卡片和它的骨架屏共用的布局。
 *
 * 卡片平分内容区的宽度，所以最右一列的右边与工具栏的「新建项目」按钮对齐。
 * 列数由内容区的宽度决定（容器查询），侧栏展开或收起时也正确。
 */
export const PROJECT_CARD_GRID_CONTAINER = "@container";

export const PROJECT_CARD_GRID =
	"grid grid-cols-1 gap-4 @xl:grid-cols-2 @4xl:grid-cols-3 @7xl:grid-cols-4";

/** 描述最多两行。高度固定为两行，所以同一行的卡片高度相同。 */
export const PROJECT_CARD_DESCRIPTION = "line-clamp-2 h-10 wrap-break-word";

/** 工具栏：左侧是搜索，右侧是「新建项目」。 */
export const PROJECT_TOOLBAR =
	"flex flex-wrap items-center justify-between gap-2";
