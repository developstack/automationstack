import type { ModuleTreeNode } from "@automationstack/api/lib/module-tree";
import type { NodeObj } from "mind-elixir";
import { describe, expect, it } from "vitest";

import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import {
	buildRunMindmap,
	keepExpandedNodes,
	resolveRunMindmapSelection,
} from "@/components/test-runs/run-mindmap-data";

const IMAGE = "![](attachment:aaaaaaaa-1111-4222-8333-444444444444)";
const RUN = { id: "run", name: "回归" };

const node = (id: string, children: ModuleTreeNode[] = []): ModuleTreeNode => ({
	children,
	id,
	name: `模块 ${id}`,
	parentId: null,
	projectId: "p1",
	sortOrder: 0,
});

const TREE = [node("pay", [node("refund")]), node("unused")];

function detail(
	id: string,
	moduleId: string,
	{ result = "untested", status = "active" } = {}
): RunCaseDetail {
	return {
		runCase: { id: `run-${id}`, result },
		testCase: {
			id,
			moduleId,
			moduleName: moduleId,
			name: `用例 ${id}`,
			priority: "P1",
			status,
			steps: [{ expected: "到账", id: "s1", step: `点击退款 ${IMAGE}` }],
		},
	} as unknown as RunCaseDetail;
}

const CASES = [
	detail("b", "refund", { result: "failed" }),
	detail("a", "refund", { status: "draft" }),
];

const outline = (item: NodeObj): unknown =>
	item.children ? { [item.topic]: item.children.map(outline) } : item.topic;

const find = (root: NodeObj, id: string): NodeObj | undefined =>
	root.id === id
		? root
		: root.children?.map((child) => find(child, id)).find(Boolean);

describe("buildRunMindmap", () => {
	const root = buildRunMindmap(RUN, CASES, TREE).nodeData;

	it("按测试任务的顺序显示模块、用例、步骤和预期结果，不显示没有用例的模块", () => {
		const steps = [{ "1. 点击退款 [图片]": ["预期：到账"] }];
		expect(outline(root)).toEqual({
			回归: [
				{
					"模块 pay": [
						{ "模块 refund": [{ "用例 b": steps }, { "用例 a": steps }] },
					],
				},
			],
		});
	});

	it("用例显示结论、不是生效时的状态和优先级；步骤默认收起", () => {
		const tags = (id: string) =>
			find(root, id)?.tags?.map((tag) =>
				typeof tag === "string" ? tag : tag.text
			);
		expect(tags("c:b")).toEqual(["失败", "P1"]);
		expect(tags("c:a")).toEqual(["草稿", "P1"]);
		expect(find(root, "c:a")?.expanded).toBe(false);
		expect(find(root, "m:refund")?.expanded).toBe(true);
	});

	it("重画时保留用户展开和收起的节点", () => {
		const previous = buildRunMindmap(RUN, CASES, TREE).nodeData;
		for (const [id, expanded] of [
			["c:a", true],
			["m:refund", false],
		] as const) {
			const target = find(previous, id);
			if (target) {
				target.expanded = expanded;
			}
		}
		const next = buildRunMindmap(
			RUN,
			[...CASES, detail("new", "refund")],
			TREE
		).nodeData;
		keepExpandedNodes(previous, next);
		expect(
			["c:a", "c:b", "c:new", "m:refund"].map((id) => find(next, id)?.expanded)
		).toEqual([true, false, false, false]);
	});
});

describe("resolveRunMindmapSelection", () => {
	it.each([
		["用例", "c:a", { item: CASES[1], kind: "case" }],
		["步骤所在的用例", "s:a:s1", { item: CASES[1], kind: "case" }],
		["预期结果所在的用例", "x:b:s1", { item: CASES[0], kind: "case" }],
		[
			"模块",
			"m:refund",
			{ kind: "module", moduleId: "refund", name: "模块 refund" },
		],
		["测试任务", "p:run", { kind: "none" }],
		["已移出的用例", "c:gone", { kind: "none" }],
		["没有选中", null, { kind: "none" }],
	])("%s", (_name, nodeId, expected) => {
		expect(resolveRunMindmapSelection(nodeId, CASES, TREE)).toEqual(expected);
	});
});
