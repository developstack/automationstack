import { SYSTEM_SUBMITTER } from "@automationstack/db/repositories/test-run-report-list-constants";
import type {
	ReportPerson,
	ReportSubmitter,
} from "@automationstack/db/repositories/test-run-report-list-repository";

import { submitterLabel } from "@/components/reports/report-list-meta";

export const ALL_PEOPLE = "all";

/** 筛选的是哪一种人，例如「提交人」。 */
export type ReportPersonRole = "创建人" | "执行人" | "提交人";

export interface PersonOption {
	label: string;
	value: string;
}

export function peopleOptions(people: readonly ReportPerson[]): PersonOption[] {
	return people.map(({ id, name }) => ({ label: name, value: id }));
}

/** 系统自动提交也是一个选项。 */
export function submitterOptions(
	submitters: readonly ReportSubmitter[]
): PersonOption[] {
	return submitters.map(({ id, name }) => ({
		label: submitterLabel(id, name),
		value: id ?? SYSTEM_SUBMITTER,
	}));
}

/**
 * 下拉框的选项。地址中的人可能不在列表中，例如这个人没有提交过报告。
 * 这时增加一个「未知」选项，使下拉框显示当前的筛选条件。
 */
export function personFilterOptions(
	role: ReportPersonRole,
	people: readonly PersonOption[],
	selected: string | undefined
): PersonOption[] {
	const options = [{ label: `全部${role}`, value: ALL_PEOPLE }, ...people];
	const known = options.some((option) => option.value === selected);
	if (selected === undefined || known) {
		return options;
	}
	return [...options, { label: `未知${role}`, value: selected }];
}
