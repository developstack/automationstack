import type { TestRunStatus } from "@automationstack/db/schema/test-runs";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@automationstack/ui/components/select";
import { useCallback } from "react";

import { KeywordFilter } from "@/components/test-runs/keyword-filter";
import {
	DEFAULT_RUN_STATUS_FILTER_LABEL,
	RUN_STATUS_LABELS,
} from "@/components/test-runs/test-run-meta";
import { TEST_RUN_STATUS_VALUES } from "@/components/test-runs/test-run-rates";
import {
	RUN_SCOPE_LABELS,
	RUN_SCOPE_VALUES,
	type RunScope,
	runScopeOf,
	type TestRunsSearch,
} from "@/components/test-runs/test-runs-search";

const ALL_STATUS = "all";

interface StatusOption {
	label: string;
	value: string;
}

const STATUS_FILTER_OPTIONS: readonly StatusOption[] = [
	{ label: DEFAULT_RUN_STATUS_FILTER_LABEL, value: ALL_STATUS },
	...TEST_RUN_STATUS_VALUES.map((value) => ({
		label: RUN_STATUS_LABELS[value],
		value,
	})),
];

interface StatusFilterProps {
	onChange: (status: TestRunStatus | undefined) => void;
	status: TestRunStatus | undefined;
}

function StatusFilter({ onChange, status }: StatusFilterProps) {
	const handleValueChange = useCallback(
		(next: string | null) =>
			onChange(
				next === null || next === ALL_STATUS
					? undefined
					: (next as TestRunStatus)
			),
		[onChange]
	);

	return (
		<Select
			items={STATUS_FILTER_OPTIONS}
			onValueChange={handleValueChange}
			value={status ?? ALL_STATUS}
		>
			<SelectTrigger aria-label="按状态筛选测试任务">
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{STATUS_FILTER_OPTIONS.map((option) => (
					<SelectItem key={option.value} value={option.value}>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

const SCOPE_OPTIONS = RUN_SCOPE_VALUES.map((value) => ({
	label: RUN_SCOPE_LABELS[value],
	value,
}));

interface ScopeFilterProps {
	onChange: (scope: RunScope) => void;
	scope: RunScope;
}

function ScopeFilter({ onChange, scope }: ScopeFilterProps) {
	const handleValueChange = useCallback(
		(next: RunScope | null) => {
			if (next !== null) {
				onChange(next);
			}
		},
		[onChange]
	);

	return (
		<Select
			items={SCOPE_OPTIONS}
			onValueChange={handleValueChange}
			value={scope}
		>
			<SelectTrigger aria-label="按范围筛选测试任务">
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{SCOPE_OPTIONS.map((option) => (
					<SelectItem key={option.value} value={option.value}>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

interface TestRunListToolbarProps {
	count: number;
	loaded: boolean;
	onKeywordChange: (keyword: string) => void;
	onScopeChange: (scope: RunScope) => void;
	onStatusChange: (status: TestRunStatus | undefined) => void;
	search: TestRunsSearch;
}

export function TestRunListToolbar({
	count,
	loaded,
	onKeywordChange,
	onScopeChange,
	onStatusChange,
	search,
}: TestRunListToolbarProps) {
	return (
		<div className="flex flex-wrap items-center justify-between gap-2">
			<div className="flex flex-wrap items-center gap-2">
				<KeywordFilter
					keyword={search.runKeyword ?? ""}
					label="搜索测试任务名称"
					onChange={onKeywordChange}
				/>
				<ScopeFilter onChange={onScopeChange} scope={runScopeOf(search)} />
				<StatusFilter onChange={onStatusChange} status={search.runStatus} />
			</div>
			<span
				aria-busy={!loaded}
				className="text-muted-foreground text-xs"
				role="status"
			>
				{loaded ? `共 ${count} 个` : ""}
			</span>
		</div>
	);
}
