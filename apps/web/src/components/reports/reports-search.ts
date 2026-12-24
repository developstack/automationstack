import { SYSTEM_SUBMITTER } from "@automationstack/db/repositories/test-run-report-list-constants";
import { z } from "zod";

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 列表范围。related 是默认值：我执行的和我创建的。 */
export const REPORT_SCOPE_VALUES = [
	"related",
	"executed",
	"created",
	"all",
] as const;

export type ReportScope = (typeof REPORT_SCOPE_VALUES)[number];

export const DEFAULT_REPORT_SCOPE: ReportScope = "related";

export const REPORT_SCOPE_LABELS: Record<ReportScope, string> = {
	all: "全部测试报告",
	created: "我创建的",
	executed: "我执行的",
	related: "与我相关",
};

/* 地址中的值不合法时忽略这个筛选条件，不显示错误页。 */
export const reportsSearchSchema = z.object({
	/** 测试任务创建人的用户 id。 */
	creator: z.uuid().optional().catch(undefined),
	/** 执行人的用户 id。 */
	executor: z.uuid().optional().catch(undefined),
	/** 提交日期的开始，本地日期 YYYY-MM-DD，包含这一天。 */
	from: z.string().regex(LOCAL_DATE).optional().catch(undefined),
	kw: z.string().optional(),
	page: z.number().int().min(1).optional().catch(undefined),
	/** 没有值时使用默认范围。 */
	scope: z.enum(REPORT_SCOPE_VALUES).optional().catch(undefined),
	/** 提交人的用户 id，或「系统自动提交」的值 SYSTEM_SUBMITTER。 */
	submitter: z
		.union([z.uuid(), z.literal(SYSTEM_SUBMITTER)])
		.optional()
		.catch(undefined),
	/** 提交日期的结束，本地日期 YYYY-MM-DD，包含这一天。 */
	to: z.string().regex(LOCAL_DATE).optional().catch(undefined),
});

export type ReportsSearch = z.infer<typeof reportsSearchSchema>;

export function reportScopeOf(search: ReportsSearch): ReportScope {
	return search.scope ?? DEFAULT_REPORT_SCOPE;
}

/** 按人筛选的条件。 */
export type ReportPersonKey = "creator" | "executor" | "submitter";

/**
 * 改变一个按人筛选的条件，回到第 1 页。选了一个人时，范围改为全部：
 * 否则默认范围只留下与当前用户有关的报告，看不到这个人的其他报告。之后仍然可以再选范围。
 */
export function withReportPerson(
	search: ReportsSearch,
	key: ReportPersonKey,
	id: string | undefined
): ReportsSearch {
	const next = { ...search, [key]: id, page: undefined };
	return id === undefined ? next : { ...next, scope: "all" };
}

/** 有没有筛选条件。范围和分页不算筛选条件。 */
export function isFilteredReportSearch(search: ReportsSearch): boolean {
	return (
		search.kw !== undefined ||
		search.creator !== undefined ||
		search.executor !== undefined ||
		search.submitter !== undefined ||
		search.from !== undefined ||
		search.to !== undefined
	);
}

/** 本地时区中这一天的 0 点。 */
function startOfLocalDay(date: string): Date {
	return new Date(`${date}T00:00:00`);
}

/** 本地时区中下一天的 0 点。用于「包含结束这一天」。 */
function startOfNextLocalDay(date: string): Date {
	const next = startOfLocalDay(date);
	next.setDate(next.getDate() + 1);
	return next;
}

/** 开始日期在结束日期之后时交换两个日期。YYYY-MM-DD 可以按字符串比较。 */
function orderedDates(
	from: string | undefined,
	to: string | undefined
): [string | undefined, string | undefined] {
	if (from !== undefined && to !== undefined && from > to) {
		return [to, from];
	}
	return [from, to];
}

export function reportListInput(projectId: string, search: ReportsSearch) {
	const [from, to] = orderedDates(search.from, search.to);
	const scope = reportScopeOf(search);
	return {
		creator: search.creator,
		executor: search.executor,
		keyword: search.kw,
		page: search.page,
		projectId,
		scope: scope === "all" ? undefined : scope,
		submittedBefore: to === undefined ? undefined : startOfNextLocalDay(to),
		submittedFrom: from === undefined ? undefined : startOfLocalDay(from),
		submitter: search.submitter,
	};
}
