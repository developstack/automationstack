import { Button } from "@automationstack/ui/components/button";
import { PencilIcon } from "lucide-react";
import { useCallback, useState } from "react";

import { CaseDetailSheet } from "@/components/cases/case-detail-sheet";

/**
 * 测试任务中的「编辑」：在抽屉中打开用例，直接进入编辑状态，可以保存。
 * 抽屉与用例库中的用例详情相同，保存的是用例库中的用例。
 */
export function RunCaseEditButton({ caseId }: { caseId: string }) {
	const [open, setOpen] = useState(false);
	const [historyOpen, setHistoryOpen] = useState(false);
	const openSheet = useCallback(() => setOpen(true), []);
	const closeSheet = useCallback(() => {
		setOpen(false);
		setHistoryOpen(false);
	}, []);

	return (
		<>
			<Button
				className="shrink-0 px-1"
				onClick={openSheet}
				size="sm"
				type="button"
				variant="link"
			>
				<PencilIcon data-icon="inline-start" />
				编辑
			</Button>
			<CaseDetailSheet
				caseId={open ? caseId : undefined}
				editOnOpen={true}
				historyOpen={historyOpen}
				onClose={closeSheet}
				onToggleHistory={setHistoryOpen}
			/>
		</>
	);
}
