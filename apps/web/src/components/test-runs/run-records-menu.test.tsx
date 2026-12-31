import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { RunRecordsMenu } from "@/components/test-runs/run-records-menu";

vi.mock("@/utils/orpc", () => ({
	orpc: {
		testRuns: {
			listEvents: { queryOptions: () => ({ queryKey: ["events"] }) },
		},
	},
}));
vi.mock("@tanstack/react-router", () => ({
	Link: ({ params: _params, to: _to, ...props }: Record<string, unknown>) => (
		<a href="/report" {...props}>
			{props.children as ReactNode}
		</a>
	),
}));

const entry = (
	id: string,
	fromStatus: string,
	toStatus: string,
	reason: string | null = null
) => ({
	actorName: "alice",
	event: { createdAt: new Date(), fromStatus, id, reason, toStatus },
});

const REVIEWED = entry("e1", "pending_review", "ready", "补充退款用例");
const RETURNED = entry("e2", "ready", "pending_review");
const REVIEWED_AGAIN = entry("e3", "pending_review", "ready");
const STARTED = entry("e4", "ready", "in_progress");

function renderMenu(events: unknown[], hasReport: boolean) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { staleTime: Number.POSITIVE_INFINITY } },
	});
	queryClient.setQueryData(["events"], events);
	render(
		<QueryClientProvider client={queryClient}>
			<RunRecordsMenu
				hasReport={hasReport}
				projectId="p1"
				runId="run-1"
				runName="回归"
			/>
		</QueryClientProvider>
	);
}

const openMenu = () =>
	fireEvent.click(screen.getByRole("button", { name: "查看记录" }));

describe("RunRecordsMenu：有内容的记录才显示", () => {
	it.each([
		["评审过，没有结论", [REVIEWED], false, ["评审记录"]],
		["评审后退回", [RETURNED, REVIEWED], false, ["评审记录"]],
		["没有评审记录，有结论", [STARTED], true, ["测试报告"]],
		["都有", [STARTED, REVIEWED], true, ["评审记录", "测试报告"]],
	])("%s", async (_name, events, hasReport, expected) => {
		renderMenu(events, hasReport);
		openMenu();
		const items = await screen.findAllByRole("menuitem");
		expect(items.map((item) => item.textContent)).toEqual(expected);
	});

	it("都没有时不显示按钮", () => {
		renderMenu([], false);
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("评审记录保留每次的意见和退回", async () => {
		renderMenu([REVIEWED_AGAIN, RETURNED, REVIEWED], false);
		openMenu();
		fireEvent.click(await screen.findByRole("menuitem", { name: "评审记录" }));
		const records = await screen.findAllByRole("listitem");
		expect(records.map((item) => item.textContent)).toEqual([
			expect.stringContaining("没有填写评审意见。"),
			expect.stringContaining("退回待评审"),
			expect.stringContaining("补充退款用例"),
		]);
	});
});
