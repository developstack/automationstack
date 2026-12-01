import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
	CaseTagFilter,
	tagOptionsWithSelected,
} from "@/components/cases/case-tag-filter";
import { renderWithQuery } from "@/test-dom-fixtures";

const TAGS_KEY = ["cases", "listTags"];

const tagQuery = vi.hoisted(() => ({ inputs: [] as unknown[] }));

vi.mock("@/utils/orpc", () => ({
	orpc: {
		cases: {
			listTags: {
				queryOptions: ({ input }: { input: unknown }) => {
					tagQuery.inputs.push(input);
					return {
						queryFn: () => Promise.resolve(["登录", "支付"]),
						queryKey: TAGS_KEY,
					};
				},
			},
		},
	},
}));

function renderFilter(tags: string[], moduleId?: string) {
	const onChange = vi.fn();
	renderWithQuery(
		<CaseTagFilter
			moduleId={moduleId}
			onChange={onChange}
			projectId="p1"
			tags={tags}
		/>,
		[TAGS_KEY, ["登录", "支付"]]
	);
	return { onChange };
}

describe("CaseTagFilter：按标签筛选", () => {
	it("点击「标签」按钮打开弹出层，按下一个标签后加入筛选", async () => {
		const { onChange } = renderFilter([]);
		const trigger = screen.getByRole("button", { name: "按标签筛选" });
		fireEvent.click(trigger);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		fireEvent.click(await screen.findByRole("button", { name: "支付" }));
		expect(onChange).toHaveBeenCalledWith(["支付"]);
	});

	it("按钮的名称说明已选几个标签", () => {
		renderFilter(["登录"]);
		expect(
			screen.getByRole("button", { name: "按标签筛选，已选 1 个" })
		).toBeDefined();
	});

	it.each([
		["选了模块：按这个模块查询标签", "m1"],
		["没选模块：查询项目中全部用例的标签", undefined],
	])("%s", (_name, moduleId) => {
		tagQuery.inputs.length = 0;
		renderFilter([], moduleId);
		expect(tagQuery.inputs).toContainEqual({ moduleId, projectId: "p1" });
	});

	it("已选的标签不在这个模块中：仍然显示，可以取消", async () => {
		const { onChange } = renderFilter(["退款"], "m1");
		fireEvent.click(
			screen.getByRole("button", { name: "按标签筛选，已选 1 个" })
		);
		fireEvent.click(await screen.findByRole("button", { name: "退款" }));
		expect(onChange).toHaveBeenCalledWith([]);
	});
});

describe("tagOptionsWithSelected", () => {
	it.each([
		["已选的都在选项中", ["登录"], ["登录", "支付"]],
		["已选的不在选项中：加在最后", ["退款", "登录"], ["登录", "支付", "退款"]],
		["没有已选的", [], ["登录", "支付"]],
	])("%s", (_name, selected, expected) => {
		expect(tagOptionsWithSelected(["登录", "支付"], selected)).toEqual(
			expected
		);
	});
});
