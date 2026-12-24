import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { TestRunListResults } from "@/components/test-runs/test-run-list-results";
import type { TestRunsSearch } from "@/components/test-runs/test-runs-search";

interface EmptyRow {
	hasVoidedRuns: boolean;
	hint: string;
	name: string;
	search: TestRunsSearch;
	title: string;
}

it.each<EmptyRow>([
	{
		hasVoidedRuns: false,
		hint: "点击右上角「新建测试任务」，挑一批用例开始这一轮测试。",
		name: "项目没有测试任务",
		search: { runScope: "all" },
		title: "还没有测试任务",
	},
	{
		hasVoidedRuns: true,
		hint: "已作废的测试任务默认不显示，在状态筛选中选「已作废」查看。",
		name: "项目的测试任务都已作废",
		search: { runScope: "all" },
		title: "所有测试任务都已作废",
	},
	{
		hasVoidedRuns: true,
		hint: "换个关键词，把状态切回「全部（不含已作废）」，或把范围改为「全部测试任务」看看。",
		name: "有筛选条件",
		search: { runKeyword: "登录" },
		title: "没有符合条件的测试任务",
	},
	{
		hasVoidedRuns: false,
		hint: "这里默认只显示指派给你的和你创建的测试任务。在范围筛选中选「全部测试任务」，查看其他人的测试任务。",
		name: "默认范围",
		search: {},
		title: "没有与你相关的测试任务",
	},
	{
		hasVoidedRuns: false,
		hint: "在范围筛选中选「全部测试任务」，查看其他人的测试任务。",
		name: "范围是指派给我的",
		search: { runScope: "assigned" },
		title: "没有指派给你的测试任务",
	},
	{
		hasVoidedRuns: false,
		hint: "在范围筛选中选「全部测试任务」，查看其他人的测试任务。",
		name: "范围是我创建的",
		search: { runScope: "created" },
		title: "没有你创建的测试任务",
	},
])(
	"列表为空，$name：显示对应的说明",
	({ hasVoidedRuns, hint, search, title }) => {
		render(
			<TestRunListResults
				hasVoidedRuns={hasVoidedRuns}
				items={[]}
				loaded
				onEdit={vi.fn()}
				search={search}
			/>
		);
		expect(screen.getByText(title)).not.toBeNull();
		expect(screen.getByText(hint)).not.toBeNull();
	}
);
