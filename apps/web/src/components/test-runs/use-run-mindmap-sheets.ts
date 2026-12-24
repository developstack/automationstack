import { useCallback, useState } from "react";

import { useAddRunCases } from "@/components/test-runs/use-test-run-mutations";

export interface RunMindmapSheets {
	/** 正在新建用例的模块。没有打开时为 undefined。 */
	createModuleId: string | undefined;
	historyOpen: boolean;
	onCloseCase: () => void;
	onCloseCreate: () => void;
	onCreated: (caseId: string) => void;
	onOpenCase: (caseId: string) => void;
	onOpenCreate: (moduleId: string) => void;
	onToggleHistory: (open: boolean) => void;
	openCaseId: string | undefined;
}

/** 脑图中打开的抽屉：新建用例和用例详情。新建的用例创建后加入这个测试任务。 */
export function useRunMindmapSheets(runId: string): RunMindmapSheets {
	const [createModuleId, setCreateModuleId] = useState<string>();
	const [openCaseId, setOpenCaseId] = useState<string>();
	const [historyOpen, setHistoryOpen] = useState(false);
	const onCloseCreate = useCallback(() => setCreateModuleId(undefined), []);
	const onCloseCase = useCallback(() => {
		setOpenCaseId(undefined);
		setHistoryOpen(false);
	}, []);
	const { mutate: addCases } = useAddRunCases(onCloseCreate);
	const onCreated = useCallback(
		(caseId: string) => {
			// 用例已经在用例库中。加入失败时也关闭表单，否则再次提交会重复创建
			addCases({ caseIds: [caseId], runId }, { onError: onCloseCreate });
		},
		[addCases, onCloseCreate, runId]
	);
	return {
		createModuleId,
		historyOpen,
		onCloseCase,
		onCloseCreate,
		onCreated,
		onOpenCase: setOpenCaseId,
		onOpenCreate: setCreateModuleId,
		onToggleHistory: setHistoryOpen,
		openCaseId,
	};
}
