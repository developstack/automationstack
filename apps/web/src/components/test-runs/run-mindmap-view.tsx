import type { ModuleTreeNode } from "@automationstack/api/lib/module-tree";
import type { TestRun } from "@automationstack/db/schema/test-runs";
import { useQuery } from "@tanstack/react-query";
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useCallback, useMemo, useState } from "react";

import { CaseCreateSheet } from "@/components/cases/case-create-sheet";
import { CaseDetailSheet } from "@/components/cases/case-detail-sheet";
import { MindmapSkeleton } from "@/components/mindmap/mindmap-skeleton";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import { RunMindmapActions } from "@/components/test-runs/run-mindmap-actions";
import {
	buildRunMindmap,
	type RunMindmapSelection,
	resolveRunMindmapSelection,
} from "@/components/test-runs/run-mindmap-data";
import {
	type RunMindmapSheets,
	useRunMindmapSheets,
} from "@/components/test-runs/use-run-mindmap-sheets";
import { orpc } from "@/utils/orpc";

const NO_MODULES: readonly ModuleTreeNode[] = [];
const SKELETON = <MindmapSkeleton scoped={false} />;

/** mind-elixir 只能在浏览器中运行，而且只有打开脑图时才需要，所以按需加载。 */
const LazyRunMindmapCanvas = lazy(async () => {
	const module = await import("@/components/test-runs/run-mindmap-canvas");
	return { default: module.RunMindmapCanvas };
});

function hasModule(tree: readonly ModuleTreeNode[], moduleId: string): boolean {
	return tree.some(
		(node) => node.id === moduleId || hasModule(node.children, moduleId)
	);
}

export interface RunMindmapViewProps {
	canEditCases: boolean;
	cases: readonly RunCaseDetail[];
	onAddCases: () => void;
	/** 切换到列表并选中这条用例。 */
	onOpenInList: (runCaseId: string) => void;
	projectId: string;
	run: TestRun;
}

function RunMindmapSheetsView({
	canEditCases,
	projectId,
	sheets,
}: {
	canEditCases: boolean;
	projectId: string;
	sheets: RunMindmapSheets;
}) {
	return (
		<>
			<CaseCreateSheet
				draftId={undefined}
				moduleId={sheets.createModuleId}
				onClose={sheets.onCloseCreate}
				onCreated={sheets.onCreated}
				open={sheets.createModuleId !== undefined}
				projectId={projectId}
			/>
			<CaseDetailSheet
				caseId={sheets.openCaseId}
				editOnOpen={canEditCases}
				historyOpen={sheets.historyOpen}
				onClose={sheets.onCloseCase}
				onToggleHistory={sheets.onToggleHistory}
			/>
		</>
	);
}

function useRunMindmapModel({
	cases,
	projectId,
	run,
}: Pick<RunMindmapViewProps, "cases" | "projectId" | "run">) {
	const treeQuery = useQuery(
		orpc.modules.tree.queryOptions({ input: { projectId } })
	);
	const tree = treeQuery.data ?? NO_MODULES;
	const [nodeId, setNodeId] = useState<string | null>(null);
	const { id, name } = run;
	const data = useMemo(
		() => buildRunMindmap({ id, name }, cases, tree),
		[cases, id, name, tree]
	);
	const selection = useMemo(
		() => resolveRunMindmapSelection(nodeId, cases, tree),
		[cases, nodeId, tree]
	);
	return {
		canCreateInModule:
			selection.kind === "module" && hasModule(tree, selection.moduleId),
		data,
		pending: treeQuery.isPending,
		selection,
		setNodeId,
	};
}

/** 操作栏的按钮，作用于选中的模块或用例。 */
function useSelectionHandlers(
	selection: RunMindmapSelection,
	{ onOpenCase, onOpenCreate }: RunMindmapSheets,
	onOpenInList: (runCaseId: string) => void
) {
	return {
		onCreateCase: useCallback(() => {
			if (selection.kind === "module") {
				onOpenCreate(selection.moduleId);
			}
		}, [onOpenCreate, selection]),
		onOpenCase: useCallback(() => {
			if (selection.kind === "case") {
				onOpenCase(selection.item.testCase.id);
			}
		}, [onOpenCase, selection]),
		onOpenInList: useCallback(() => {
			if (selection.kind === "case") {
				onOpenInList(selection.item.runCase.id);
			}
		}, [onOpenInList, selection]),
	};
}

/** 测试任务的脑图：评审时用来讲解，也可以补用例和编辑用例。节点本身不能修改。 */
export function RunMindmapView(props: RunMindmapViewProps) {
	const { canEditCases, onAddCases, projectId, run } = props;
	const model = useRunMindmapModel(props);
	const sheets = useRunMindmapSheets(run.id);
	const handlers = useSelectionHandlers(
		model.selection,
		sheets,
		props.onOpenInList
	);
	if (model.pending) {
		return SKELETON;
	}
	return (
		<>
			<ClientOnly fallback={SKELETON}>
				<Suspense fallback={SKELETON}>
					<LazyRunMindmapCanvas
						actions={
							<RunMindmapActions
								{...handlers}
								canCreateInModule={model.canCreateInModule}
								canEditCases={canEditCases}
								onAddCases={onAddCases}
								selection={model.selection}
							/>
						}
						data={model.data}
						onSelect={model.setNodeId}
					/>
				</Suspense>
			</ClientOnly>
			<RunMindmapSheetsView
				canEditCases={canEditCases}
				projectId={projectId}
				sheets={sheets}
			/>
		</>
	);
}
