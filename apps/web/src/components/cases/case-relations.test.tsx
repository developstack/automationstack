import type { TestCase } from "@automationstack/db/schema/test-cases";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes } from "react";
import { describe, expect, it, vi } from "vitest";

import { CaseMatchHint } from "@/components/cases/case-match-hint";
import { CaseRelations } from "@/components/cases/case-relations";

const EXECUTOR_AND_VERSION = /alice · v3$/;
const LOAD_FAILED = /没有读取到/;

const relations = vi.hoisted(() => vi.fn());

vi.mock("@/utils/orpc", () => ({
	orpc: {
		cases: {
			relations: {
				queryOptions: ({ input }: { input: unknown }) => ({
					queryFn: () => relations(input),
					queryKey: ["relations", input],
					retry: false,
				}),
			},
		},
	},
}));

vi.mock("@tanstack/react-router", () => ({
	Link: ({
		children,
		params: _params,
		search: _search,
		to,
		...props
	}: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string } & Record<
			string,
			unknown
		>) => (
		<a href={to} {...props}>
			{children}
		</a>
	),
}));

function renderRelations() {
	render(
		<QueryClientProvider client={new QueryClient()}>
			<CaseRelations caseId="c1" projectId="p1" />
		</QueryClientProvider>
	);
}

describe("用例详情中的最近执行和被引用", () => {
	it("显示执行结果、测试任务的链接、说明和引用它的用例", async () => {
		relations.mockResolvedValue({
			latestExecution: {
				caseVersion: 3,
				comment: "余额没有变化",
				executedAt: new Date("2026-03-02T00:00:00Z"),
				executedByName: "alice",
				result: "failed",
				runId: "r1",
				runName: "三月回归",
				stepResults: [],
			},
			referencedBy: [
				{ id: "c2", name: "对账", priority: "P1", status: "active" },
				{ id: "c3", name: "旧对账", priority: "P1", status: "deprecated" },
			],
		});
		renderRelations();
		const run = await screen.findByRole("link", { name: "三月回归" });
		expect(run.getAttribute("href")).toContain("/test-runs/");
		expect(screen.getByText(EXECUTOR_AND_VERSION)).toBeTruthy();
		expect(screen.getByText("余额没有变化")).toBeTruthy();
		expect(screen.getByRole("link", { name: "对账" })).toBeTruthy();
		expect(screen.getByRole("link", { name: "旧对账（已废弃）" })).toBeTruthy();
	});

	it("没有执行过、没有被引用", async () => {
		relations.mockResolvedValue({ latestExecution: null, referencedBy: [] });
		renderRelations();
		expect(await screen.findByText("还没有执行过。")).toBeTruthy();
		expect(screen.getByText("没有用例引用它。")).toBeTruthy();
	});

	it("读取失败时说明原因", async () => {
		relations.mockRejectedValue(new Error("断网"));
		renderRelations();
		expect(await screen.findByText(LOAD_FAILED)).toBeTruthy();
	});
});

describe("搜索结果中名称下面的匹配位置", () => {
	const testCase = {
		name: "退款",
		preconditions: "已登录",
		steps: [{ expected: "余额增加", id: "s1", step: "点击退款" }],
	} as unknown as TestCase;

	it.each([
		["登录", "前置条件：已登录"],
		["余额", "步骤 1 的预期结果：余额增加"],
		["点击", "步骤 1：点击退款"],
	])("搜索「%s」", (keyword, text) => {
		render(<CaseMatchHint keyword={keyword} testCase={testCase} />);
		expect(screen.getByText(text)).toBeTruthy();
	});

	it("名称包含关键字时不显示", () => {
		const { container } = render(
			<CaseMatchHint keyword="退款" testCase={testCase} />
		);
		expect(container.textContent).toBe("");
	});
});
