import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { dropStep } from "@/components/cases/step-order";
import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import {
	type RunCaseOrder,
	runCaseOrderMutationKey,
	sortRunCases,
	useSaveRunCaseOrder,
} from "@/components/test-runs/use-save-run-case-order";

/** 最后一次拖动后等待这么久才保存，所以连续拖动只发送一个请求。 */
export const ORDER_SAVE_DELAY_MS = 800;

export type MoveRunCase = (activeId: string, overId: string) => void;

const idsOf = (cases: readonly RunCaseDetail[]) =>
	cases.map((item) => item.runCase.id);

const sameOrder = (a: readonly string[], b: readonly string[]) =>
	a.length === b.length && a.every((id, index) => id === b[index]);

/** 把一条用例放到同模块另一条用例的位置。不能移动时返回原数组。 */
export function moveRunCase(
	cases: readonly RunCaseDetail[],
	activeId: string,
	overId: string
): readonly RunCaseDetail[] {
	const active = cases.find((item) => item.runCase.id === activeId);
	const siblings = cases
		.filter((item) => item.testCase.moduleId === active?.testCase.moduleId)
		.map((item) => ({ id: item.runCase.id }));
	const moved = dropStep(siblings, activeId, overId);
	return moved === siblings
		? cases
		: sortRunCases(
				cases,
				moved.map((item) => item.id)
			);
}

/** 需要保存的用例，按新的顺序：以前没有保存的，加上这次位置改变的。 */
function movedIds(
	unsaved: RunCaseOrder | null,
	shownIds: readonly string[],
	nextIds: readonly string[]
): string[] {
	const moved = new Set(unsaved?.runCaseIds);
	for (const [index, id] of nextIds.entries()) {
		if (id !== shownIds[index]) {
			moved.add(id);
		}
	}
	return nextIds.filter((id) => moved.has(id));
}

/** 尚未发送的顺序。停止拖动、离开页面或切换标签页时发送。 */
function useDelayedSave(save: (order: RunCaseOrder) => void) {
	const unsent = useRef<RunCaseOrder | null>(null);
	const timer = useRef<number | undefined>(undefined);

	const flush = useCallback(() => {
		window.clearTimeout(timer.current);
		const order = unsent.current;
		unsent.current = null;
		if (order !== null) {
			save(order);
		}
	}, [save]);

	const schedule = useCallback(
		(order: RunCaseOrder | null) => {
			window.clearTimeout(timer.current);
			unsent.current = order;
			if (order !== null) {
				timer.current = window.setTimeout(flush, ORDER_SAVE_DELAY_MS);
			}
		},
		[flush]
	);

	useEffect(() => {
		const onVisibilityChange = () => {
			if (document.visibilityState === "hidden") {
				flush();
			}
		};
		document.addEventListener("visibilitychange", onVisibilityChange);
		// 刷新时，pagehide 在新页面读取数据之后才触发，所以也监听 beforeunload
		window.addEventListener("beforeunload", flush);
		window.addEventListener("pagehide", flush);
		return () => {
			document.removeEventListener("visibilitychange", onVisibilityChange);
			window.removeEventListener("beforeunload", flush);
			window.removeEventListener("pagehide", flush);
			flush();
		};
	}, [flush]);

	return schedule;
}

/**
 * 测试任务中用例的顺序。拖动后马上显示新的顺序，停止拖动后才保存。
 * 保存前如果列表被刷新，仍然显示拖动后的顺序。保存失败时恢复为服务端的顺序。
 */
export function useRunCaseOrder(
	runId: string,
	serverCases: readonly RunCaseDetail[]
): { cases: readonly RunCaseDetail[]; moveCase: MoveRunCase } {
	const queryClient = useQueryClient();
	const [pending, setPending] = useState<RunCaseOrder | null>(null);
	const clearSaved = useCallback(
		(saved: RunCaseOrder) =>
			setPending((current) => (current === saved ? null : current)),
		[]
	);
	const { mutate } = useSaveRunCaseOrder(runId, clearSaved);
	const schedule = useDelayedSave(mutate);

	const active = pending?.runId === runId ? pending : null;
	const cases = useMemo(
		() =>
			active === null
				? serverCases
				: sortRunCases(serverCases, active.runCaseIds),
		[active, serverCases]
	);

	const moveCase = useCallback<MoveRunCase>(
		(activeId, overId) => {
			const next = moveRunCase(cases, activeId, overId);
			if (next === cases) {
				return;
			}
			const nextIds = idsOf(next);
			const saving =
				queryClient.isMutating({
					mutationKey: runCaseOrderMutationKey(runId),
				}) > 0;
			// 拖回原来的位置，并且没有正在保存的顺序：不需要请求
			if (!saving && sameOrder(nextIds, idsOf(serverCases))) {
				setPending(null);
				schedule(null);
				return;
			}
			const order = {
				runCaseIds: movedIds(active, idsOf(cases), nextIds),
				runId,
			};
			setPending(order);
			schedule(order);
		},
		[active, cases, queryClient, runId, schedule, serverCases]
	);

	return { cases, moveCase };
}
