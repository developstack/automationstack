import { CASE_ATTACHMENT_REF_PATTERN } from "@automationstack/api/lib/case-attachment-ref";
import type { ModuleTreeNode } from "@automationstack/api/lib/module-tree";
import type { MindElixirData, NodeObj } from "mind-elixir";

import {
	type MindmapCaseInput,
	type MindmapModuleInput,
	toMindElixirData,
} from "@/components/mindmap/mindmap-adapter";
import { planMindmapRender } from "@/components/mindmap/mindmap-budget";
import {
	decodeMindmapNodeId,
	isStepNodeRef,
} from "@/components/mindmap/mindmap-node-id";
import {
	buildCaseStatusTag,
	buildPriorityTag,
	buildToneTag,
} from "@/components/mindmap/mindmap-tags";
import { RESULT_TONES } from "@/components/status/status-badge-meta";
import {
	buildRunCaseGroups,
	type RunCaseGroup,
} from "@/components/test-runs/run-case-groups";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import { RESULT_LABELS } from "@/components/test-runs/test-run-meta";

const IMAGE_TEXT = "[图片]";

/** 节点只显示文字，所以正文中的图片写成「[图片]」。图片在用例详情中查看。 */
function plainText(text: string): string {
	return text.replace(new RegExp(CASE_ATTACHMENT_REF_PATTERN, "g"), IMAGE_TEXT);
}

function toCaseInput(item: RunCaseDetail, sortOrder: number): MindmapCaseInput {
	const { testCase } = item;
	return {
		id: testCase.id,
		moduleId: testCase.moduleId,
		name: testCase.name,
		priority: testCase.priority,
		sortOrder,
		status: testCase.status,
		steps: testCase.steps.map((step) => ({
			...step,
			expected: plainText(step.expected),
			step: plainText(step.step),
		})),
	};
}

function toModuleInput(
	group: RunCaseGroup,
	sortOrder: number
): MindmapModuleInput {
	return {
		children: group.children.map(toModuleInput),
		id: group.moduleId,
		name: group.moduleName,
		sortOrder,
	};
}

/** 测试任务的脑图：测试任务 → 模块 → 用例 → 步骤 → 预期结果。模块和用例的顺序与列表相同。 */
export function buildRunMindmap(
	run: { id: string; name: string },
	cases: readonly RunCaseDetail[],
	tree: readonly ModuleTreeNode[]
): MindElixirData {
	const input = {
		cases: cases.map(toCaseInput),
		modules: buildRunCaseGroups(cases, tree).map(toModuleInput),
		projectId: run.id,
		projectName: run.name,
	};
	const results = new Map(
		cases.map((item) => [item.testCase.id, item.runCase.result])
	);
	return toMindElixirData(input, planMindmapRender(input), (caseInput) => {
		const result = results.get(caseInput.id) ?? "untested";
		return [
			...(result === "untested"
				? []
				: [buildToneTag(RESULT_LABELS[result], RESULT_TONES[result])]),
			...(caseInput.status === "active"
				? []
				: [buildCaseStatusTag(caseInput.status)]),
			buildPriorityTag(caseInput.priority),
		];
	});
}

export type RunMindmapSelection =
	| { item: RunCaseDetail; kind: "case" }
	| { kind: "module"; moduleId: string; name: string }
	| { kind: "none" };

const NO_SELECTION: RunMindmapSelection = { kind: "none" };

function moduleNameOf(
	moduleId: string,
	groups: readonly RunCaseGroup[]
): string | null {
	for (const group of groups) {
		const name =
			group.moduleId === moduleId
				? group.moduleName
				: moduleNameOf(moduleId, group.children);
		if (name !== null) {
			return name;
		}
	}
	return null;
}

/** 选中的节点对应的模块或用例。选中步骤或预期结果时，返回它所在的用例。 */
export function resolveRunMindmapSelection(
	nodeId: string | null,
	cases: readonly RunCaseDetail[],
	tree: readonly ModuleTreeNode[]
): RunMindmapSelection {
	const ref = nodeId === null ? null : decodeMindmapNodeId(nodeId);
	if (ref === null || ref.kind === "project") {
		return NO_SELECTION;
	}
	if (ref.kind === "module") {
		const name = moduleNameOf(ref.id, buildRunCaseGroups(cases, tree));
		return name === null
			? NO_SELECTION
			: { kind: "module", moduleId: ref.id, name };
	}
	const caseId = isStepNodeRef(ref) ? ref.caseId : ref.id;
	const item = cases.find(({ testCase }) => testCase.id === caseId);
	return item === undefined ? NO_SELECTION : { item, kind: "case" };
}

function collectExpanded(node: NodeObj, into: Map<string, boolean>): void {
	if (node.expanded !== undefined) {
		into.set(node.id, node.expanded);
	}
	for (const child of node.children ?? []) {
		collectExpanded(child, into);
	}
}

/** 数据更新后重画时，保留用户展开和收起的节点。新的节点使用默认的状态。 */
export function keepExpandedNodes(previous: NodeObj, next: NodeObj): void {
	const states = new Map<string, boolean>();
	collectExpanded(previous, states);
	const apply = (node: NodeObj) => {
		const expanded = states.get(node.id);
		if (expanded !== undefined) {
			node.expanded = expanded;
		}
		for (const child of node.children ?? []) {
			apply(child);
		}
	};
	apply(next);
}
