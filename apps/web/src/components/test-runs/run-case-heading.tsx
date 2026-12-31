import type { TestRunCaseResult } from "@automationstack/db/schema/test-runs";
import type { ReactNode } from "react";

import { RunCaseEditButton } from "@/components/test-runs/run-case-edit-button";
import { RunCaseHeaderActions } from "@/components/test-runs/run-case-header-actions";
import { RunCaseResultBadge } from "@/components/test-runs/run-case-result-badge";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import { RUN_SECTION_TEXT } from "@/components/test-runs/run-panel-typography";

type RunTestCase = RunCaseDetail["testCase"];

function HeadingResultBadge({ result }: { result: TestRunCaseResult }) {
	if (result === "untested") {
		return null;
	}
	return <RunCaseResultBadge result={result} />;
}

function RunCaseMetaLine({
	assignee,
	testCase,
}: {
	assignee: ReactNode;
	testCase: RunTestCase;
}) {
	return (
		<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
			<span className={RUN_SECTION_TEXT}>模块：{testCase.moduleName}</span>
			<span className={RUN_SECTION_TEXT}>
				维护人：{testCase.maintainer ?? "—"}
			</span>
			{assignee}
		</div>
	);
}

export interface RunCaseHeadingProps {
	assignee: ReactNode;
	canConclude: boolean;
	editing: boolean;
	/** 已提交或已作废的测试任务：不显示「编辑」。 */
	locked: boolean;
	onEdit: (() => void) | null;
	onReset: () => void;
	runCase: RunCaseDetail["runCase"];
	testCase: RunTestCase;
}

export function RunCaseHeading({
	assignee,
	canConclude,
	editing,
	locked,
	onEdit,
	onReset,
	runCase,
	testCase,
}: RunCaseHeadingProps) {
	return (
		// 滚动用例时标题固定在顶部，可以随时点击「编辑」。
		// bg-background 上叠 bg-muted/40，与滚动区域的背景相同，下面的内容不透出来。
		<div className="sticky top-0 z-10 -mx-4 -mt-4 bg-background">
			<div className="flex flex-col gap-2 border-b bg-muted/40 px-4 pt-4 pb-3">
				<div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
					<div className="flex min-w-0 flex-wrap items-center gap-2">
						<h2 className="min-w-0 break-words font-medium text-base">
							{testCase.name}
						</h2>
						<HeadingResultBadge result={runCase.result} />
						{locked ? null : <RunCaseEditButton caseId={testCase.id} />}
					</div>
					<RunCaseHeaderActions
						canConclude={canConclude}
						editing={editing}
						onEdit={onEdit}
						onReset={onReset}
						runCase={runCase}
					/>
				</div>
				<RunCaseMetaLine assignee={assignee} testCase={testCase} />
			</div>
		</div>
	);
}
