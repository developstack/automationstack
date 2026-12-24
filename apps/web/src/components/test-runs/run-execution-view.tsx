import { RunExecutionLayout } from "@/components/test-runs/run-execution-layout";
import {
	type RunExecutionOptions,
	useRunExecution,
} from "@/components/test-runs/run-execution-state";
import type { RunView } from "@/components/test-runs/run-view-switch";

export interface RunExecutionViewProps extends RunExecutionOptions {
	onOpenInList: (runCaseId: string) => void;
	onViewChange: (view: RunView) => void;
	projectId: string;
	view: RunView;
}

export function RunExecutionView(props: RunExecutionViewProps) {
	const state = useRunExecution(props);
	return (
		<RunExecutionLayout
			{...state}
			onOpenInList={props.onOpenInList}
			onViewChange={props.onViewChange}
			projectId={props.projectId}
			view={props.view}
		/>
	);
}
