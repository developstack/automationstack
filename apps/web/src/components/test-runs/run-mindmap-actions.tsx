import { Button } from "@automationstack/ui/components/button";
import {
	EyeIcon,
	FilePlus2Icon,
	ListPlusIcon,
	PencilIcon,
	PlayIcon,
} from "lucide-react";

import type { RunMindmapSelection } from "@/components/test-runs/run-mindmap-data";

export interface RunMindmapActionsProps {
	/** 选中的模块还在用例库中。已删除的模块不能新建用例。 */
	canCreateInModule: boolean;
	/** 已提交或已作废的测试任务为 false：只能查看。 */
	canEditCases: boolean;
	onAddCases: () => void;
	onCreateCase: () => void;
	onOpenCase: () => void;
	onOpenInList: () => void;
	selection: RunMindmapSelection;
}

function hintOf(canEditCases: boolean): string {
	return canEditCases
		? "点击模块可以补用例，点击用例可以打开和编辑"
		: "点击用例可以查看详情";
}

function CaseActions({
	canEditCases,
	onOpenCase,
	onOpenInList,
}: Pick<
	RunMindmapActionsProps,
	"canEditCases" | "onOpenCase" | "onOpenInList"
>) {
	return (
		<>
			<Button onClick={onOpenCase} size="sm" type="button" variant="outline">
				{canEditCases ? (
					<PencilIcon aria-hidden="true" data-icon="inline-start" />
				) : (
					<EyeIcon aria-hidden="true" data-icon="inline-start" />
				)}
				{canEditCases ? "编辑用例" : "查看用例"}
			</Button>
			<Button onClick={onOpenInList} size="sm" type="button" variant="ghost">
				<PlayIcon aria-hidden="true" data-icon="inline-start" />
				在列表中打开
			</Button>
		</>
	);
}

function ModuleActions({
	canCreate,
	onAddCases,
	onCreateCase,
}: {
	canCreate: boolean;
	onAddCases: () => void;
	onCreateCase: () => void;
}) {
	return (
		<>
			{canCreate ? (
				<Button onClick={onCreateCase} size="sm" type="button">
					<FilePlus2Icon aria-hidden="true" data-icon="inline-start" />
					新建用例
				</Button>
			) : null}
			<Button onClick={onAddCases} size="sm" type="button" variant="outline">
				<ListPlusIcon aria-hidden="true" data-icon="inline-start" />
				从用例库添加
			</Button>
		</>
	);
}

function selectionName(selection: RunMindmapSelection): string | null {
	if (selection.kind === "case") {
		return selection.item.testCase.name;
	}
	return selection.kind === "module" ? selection.name : null;
}

/** 脑图上方的操作栏：显示选中的模块或用例，以及可以对它做的操作。 */
export function RunMindmapActions(props: RunMindmapActionsProps) {
	const { canCreateInModule, canEditCases, selection } = props;
	const name = selectionName(selection);
	return (
		<div className="flex min-h-12 shrink-0 flex-wrap items-center gap-2 border-b bg-card px-3 py-2">
			{name === null ? (
				<span className="text-muted-foreground text-sm">
					{hintOf(canEditCases)}
				</span>
			) : (
				<span className="min-w-0 truncate font-medium text-sm">{name}</span>
			)}
			<div className="ml-auto flex shrink-0 items-center gap-2">
				{selection.kind === "case" ? (
					<CaseActions
						canEditCases={canEditCases}
						onOpenCase={props.onOpenCase}
						onOpenInList={props.onOpenInList}
					/>
				) : null}
				{selection.kind !== "case" && canEditCases ? (
					<ModuleActions
						canCreate={selection.kind === "module" && canCreateInModule}
						onAddCases={props.onAddCases}
						onCreateCase={props.onCreateCase}
					/>
				) : null}
			</div>
		</div>
	);
}
