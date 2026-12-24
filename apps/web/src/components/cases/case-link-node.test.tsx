import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CaseLinkScopeProvider } from "@/components/cases/case-link-context";
import { MarkdownRender } from "@/components/cases/markdown-render";

const CASE_ID = "aaaaaaaa-1111-4222-8333-444444444444";
const TEXT = `先执行 [@旧名称](case:${CASE_ID})。`;

const linkTargets = vi.hoisted(() => vi.fn());

vi.mock("@/utils/orpc", () => ({
	orpc: {
		cases: {
			linkTargets: {
				queryOptions: ({ input }: { input: unknown }) => ({
					queryFn: () => linkTargets(input),
					queryKey: ["linkTargets", input],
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
		to: _to,
		...props
	}: AnchorHTMLAttributes<HTMLAnchorElement> & Record<string, unknown>) => (
		<a href="/case" {...props}>
			{children}
		</a>
	),
}));

function renderText(newTab = false) {
	render(
		<QueryClientProvider client={new QueryClient()}>
			<CaseLinkScopeProvider newTab={newTab} projectId="p1">
				<MarkdownRender text={TEXT} />
			</CaseLinkScopeProvider>
		</QueryClientProvider>
	);
}

beforeEach(() => {
	linkTargets.mockReset();
});

describe("正文中的用例链接", () => {
	it.each([
		["active", "@新名称"],
		["deprecated", "@新名称（已废弃）"],
	])("用例状态是 %s 时，显示用例现在的名称", async (status, name) => {
		linkTargets.mockResolvedValue([{ id: CASE_ID, name: "新名称", status }]);
		renderText();
		expect(await screen.findByRole("link", { name })).toBeTruthy();
		expect(linkTargets).toHaveBeenCalledWith({
			caseIds: [CASE_ID],
			projectId: "p1",
		});
	});

	it("用例已删除时，不是链接", async () => {
		linkTargets.mockResolvedValue([]);
		renderText();
		await vi.waitFor(() => expect(screen.queryByRole("link")).toBeNull());
		expect(screen.getByText("@旧名称")).toBeTruthy();
	});

	it.each([
		[true, "_blank"],
		[false, null],
	])("newTab 是 %s 时，target 是 %s", (newTab, target) => {
		linkTargets.mockReturnValue(new Promise(() => undefined));
		renderText(newTab);
		const link = screen.getByRole("link", { name: "@旧名称" });
		expect(link.getAttribute("target")).toBe(target);
	});

	it("不在项目中时只显示文字", () => {
		render(<MarkdownRender text={TEXT} />);
		expect(screen.queryByRole("link")).toBeNull();
		expect(screen.getByText("@旧名称")).toBeTruthy();
	});
});
