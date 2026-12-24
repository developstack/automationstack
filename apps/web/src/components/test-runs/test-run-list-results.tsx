import type { TestRunListItem } from "@automationstack/db/repositories/test-runs-repository";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@automationstack/ui/components/empty";
import { ClipboardListIcon } from "lucide-react";

import {
	DEFAULT_RUN_STATUS_FILTER_LABEL,
	RUN_STATUS_LABELS,
} from "@/components/test-runs/test-run-meta";
import { TestRunTable } from "@/components/test-runs/test-run-table";
import {
	isFilteredRunSearch,
	RUN_SCOPE_LABELS,
	type RunScope,
	runScopeOf,
	type TestRunsSearch,
} from "@/components/test-runs/test-runs-search";

/**
 * 列表为空的情况：有筛选条件、范围内没有测试任务（指派给我的、我创建的、与我相关）、
 * 测试任务都已作废、项目还没有测试任务。
 */
type EmptyKind = "filtered" | "allVoided" | "none" | Exclude<RunScope, "all">;

const SHOW_ALL_HINT = `在范围筛选中选「${RUN_SCOPE_LABELS.all}」，查看其他人的测试任务。`;

const EMPTY_TEXTS: Record<EmptyKind, { hint: string; title: string }> = {
	allVoided: {
		hint: `已作废的测试任务默认不显示，在状态筛选中选「${RUN_STATUS_LABELS.voided}」查看。`,
		title: "所有测试任务都已作废",
	},
	assigned: { hint: SHOW_ALL_HINT, title: "没有指派给你的测试任务" },
	created: { hint: SHOW_ALL_HINT, title: "没有你创建的测试任务" },
	filtered: {
		hint: `换个关键词，把状态切回「${DEFAULT_RUN_STATUS_FILTER_LABEL}」，或把范围改为「${RUN_SCOPE_LABELS.all}」看看。`,
		title: "没有符合条件的测试任务",
	},
	none: {
		hint: "点击右上角「新建测试任务」，挑一批用例开始这一轮测试。",
		title: "还没有测试任务",
	},
	related: {
		hint: `这里默认只显示指派给你的和你创建的测试任务。${SHOW_ALL_HINT}`,
		title: "没有与你相关的测试任务",
	},
};

function TestRunEmpty({ kind }: { kind: EmptyKind }) {
	const { hint, title } = EMPTY_TEXTS[kind];
	return (
		<Empty>
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<ClipboardListIcon aria-hidden="true" />
				</EmptyMedia>
				<EmptyTitle>{title}</EmptyTitle>
				<EmptyDescription>{hint}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}

function emptyKind(search: TestRunsSearch, hasVoidedRuns: boolean): EmptyKind {
	if (isFilteredRunSearch(search)) {
		return "filtered";
	}
	const scope = runScopeOf(search);
	if (scope !== "all") {
		return scope;
	}
	return hasVoidedRuns ? "allVoided" : "none";
}

interface TestRunListResultsProps {
	/** 项目中有已作废的测试任务。只在范围是全部、不筛选、列表为空时用到。 */
	hasVoidedRuns: boolean;
	items: TestRunListItem[];
	loaded: boolean;
	onEdit: (runId: string) => void;
	search: TestRunsSearch;
}

export function TestRunListResults({
	hasVoidedRuns,
	items,
	loaded,
	onEdit,
	search,
}: TestRunListResultsProps) {
	if (!loaded) {
		return null;
	}
	if (items.length === 0) {
		return <TestRunEmpty kind={emptyKind(search, hasVoidedRuns)} />;
	}
	return <TestRunTable items={items} onEdit={onEdit} />;
}
