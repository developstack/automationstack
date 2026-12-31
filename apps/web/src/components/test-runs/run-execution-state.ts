import type { PublicUser } from "@automationstack/db/schema/users";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
	type Dispatch,
	type SetStateAction,
	useCallback,
	useState,
} from "react";

import { useSession } from "@/components/auth/use-session";
import {
	type RunBulkHandlers,
	type RunVerdictHandlers,
	useRunBulkHandlers,
	useRunCaseMutations,
	useRunVerdictHandlers,
} from "@/components/test-runs/run-execution-handlers";
import {
	DEFAULT_RUN_CASE_FILTER,
	type MyProgress,
	myProgressOf,
	type RunCaseDetail,
	type RunCaseFilter,
	type TestRunDetailView,
} from "@/components/test-runs/run-execution-meta";
import {
	type CheckedIds,
	type RunCaseSelection,
	useCheckedIds,
	useRunCaseSelection,
} from "@/components/test-runs/run-execution-selection";
import {
	type RunPermissions,
	runPermissions,
} from "@/components/test-runs/test-run-meta";
import {
	type RunAssignHandlers,
	useAssignHandlers,
} from "@/components/test-runs/use-assign-handlers";
import { useAttachmentStorageStatus } from "@/components/test-runs/use-attachment-upload";
import {
	type MoveRunCase,
	useRunCaseOrder,
} from "@/components/test-runs/use-run-case-order";
import { useCasePresence } from "@/realtime/use-editing";
import { orpc } from "@/utils/orpc";

export interface RunAttachmentStorage {
	markUnavailable: () => void;
	unavailable: boolean;
}

export function useRunAttachmentStorage(): RunAttachmentStorage {
	const storageStatusQuery = useAttachmentStorageStatus();
	const [storageFailed, setStorageFailed] = useState(false);
	const markUnavailable = useCallback(() => setStorageFailed(true), []);
	return {
		markUnavailable,
		unavailable: storageFailed || storageStatusQuery.data?.configured === false,
	};
}

export interface RunExecutionData {
	cases: readonly RunCaseDetail[];
	filter: RunCaseFilter;
	/** 指派给当前用户的用例的进度。 */
	mine: MyProgress;
	moveCase: MoveRunCase;
	permissions: RunPermissions;
	run: TestRunDetailView["run"];
	setFilter: Dispatch<SetStateAction<RunCaseFilter>>;
	submittedByName: TestRunDetailView["submittedByName"];
	user: PublicUser | null;
	voidedByName: TestRunDetailView["voidedByName"];
}

export function useRunExecutionData(runId: string): RunExecutionData {
	const detailQuery = useSuspenseQuery(
		orpc.testRuns.get.queryOptions({ input: { runId } })
	);
	const { run, submittedByName, voidedByName } = detailQuery.data;
	const { cases, moveCase } = useRunCaseOrder(runId, detailQuery.data.cases);
	const { user } = useSession();
	const [filter, setFilter] = useState<RunCaseFilter>(DEFAULT_RUN_CASE_FILTER);
	return {
		cases,
		filter,
		mine: myProgressOf(cases, user?.id ?? null),
		moveCase,
		permissions: runPermissions(run.status),
		run,
		setFilter,
		submittedByName,
		user,
		voidedByName,
	};
}

export interface RunExecutionOptions {
	onSelectRunCase: (runCaseId: string | undefined) => void;
	runId: string;
	selectedRunCaseId: string | undefined;
}

export interface RunExecutionState {
	addOpen: boolean;
	assign: RunAssignHandlers;
	bulk: RunBulkHandlers;
	checked: CheckedIds;
	data: RunExecutionData;
	onCloseAdd: () => void;
	onOpenAdd: () => void;
	selection: RunCaseSelection;
	storage: RunAttachmentStorage;
	verdict: RunVerdictHandlers;
}

export function useRunExecution(
	options: RunExecutionOptions
): RunExecutionState {
	const { onSelectRunCase, runId, selectedRunCaseId } = options;
	const data = useRunExecutionData(runId);
	const [addOpen, setAddOpen] = useState(false);
	const storage = useRunAttachmentStorage();
	const checked = useCheckedIds();
	const selection = useRunCaseSelection({
		cases: data.cases,
		filter: data.filter,
		selectedRunCaseId,
		user: data.user,
	});

	useCasePresence(selection.selectedTestCaseId, false);

	const mutations = useRunCaseMutations();
	const verdict = useRunVerdictHandlers({
		mutations,
		onSelectRunCase,
		selection,
	});
	const bulk = useRunBulkHandlers({
		checked,
		mutations,
		runId,
		selection,
	});
	const assign = useAssignHandlers({ checked, mutations, runId, selection });
	const openAdd = useCallback(() => setAddOpen(true), []);
	const closeAdd = useCallback(() => setAddOpen(false), []);

	return {
		addOpen,
		assign,
		bulk,
		checked,
		data,
		onCloseAdd: closeAdd,
		onOpenAdd: openAdd,
		selection,
		storage,
		verdict,
	};
}
