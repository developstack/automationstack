/**
 * 报告列表的列。表格和骨架屏使用同一份定义，所以两者的列宽相同。
 * width 为空的列占剩余的宽度。skeletonHead 和 skeletonValue 是骨架屏中标题和值的宽度。
 */
export const REPORT_COLUMNS = [
	{
		label: "测试报告",
		skeletonHead: "w-14",
		skeletonValue: "w-4/5",
		width: "",
	},
	{
		label: "提交时间",
		skeletonHead: "w-14",
		skeletonValue: "w-full",
		width: "w-28",
	},
	{ label: "创建人", skeletonHead: "w-10", skeletonValue: "w-1/2", width: "" },
	{ label: "执行人", skeletonHead: "w-10", skeletonValue: "w-1/2", width: "" },
	{ label: "提交人", skeletonHead: "w-10", skeletonValue: "w-1/2", width: "" },
	{
		label: "用例数",
		skeletonHead: "w-10",
		skeletonValue: "w-1/2",
		width: "w-16",
	},
	{
		label: "通过率",
		skeletonHead: "w-10",
		skeletonValue: "w-1/2",
		width: "w-20",
	},
	{ label: "失败", skeletonHead: "w-7", skeletonValue: "w-1/2", width: "w-14" },
	{ label: "阻塞", skeletonHead: "w-7", skeletonValue: "w-1/2", width: "w-14" },
] as const;

/** 提交人的显示名称。提交人为空表示系统自动提交；有 id 没有名称表示账号已删除。 */
export function submitterLabel(id: string | null, name: string | null): string {
	if (id === null) {
		return "系统自动提交";
	}
	return name ?? "已删除的账号";
}
