import { applyRunCaseOrder } from "@automationstack/db/repositories/test-run-case-order-core";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import { client, orpc } from "@/utils/orpc";

/** 位置改变的用例，按新的相对顺序。 */
export interface RunCaseOrder {
	runCaseIds: readonly string[];
	runId: string;
}

/** 浏览器限制 keepalive 请求的大小为 64 KiB。一个 id 约 40 字节。 */
const KEEPALIVE_MAX_IDS = 1500;

export function runCaseOrderMutationKey(runId: string) {
	return ["testRunCaseReorder", runId];
}

export function sortRunCases(
	cases: readonly RunCaseDetail[],
	runCaseIds: readonly string[]
): RunCaseDetail[] {
	const byId = new Map(cases.map((item) => [item.runCase.id, item]));
	return applyRunCaseOrder([...byId.keys()], runCaseIds).flatMap(
		(id) => byId.get(id) ?? []
	);
}

/** 保存用例的顺序。成功后直接修改缓存，不重新请求整个测试任务。 */
export function useSaveRunCaseOrder(
	runId: string,
	onSettled: (order: RunCaseOrder) => void
) {
	const queryClient = useQueryClient();
	const mutationKey = runCaseOrderMutationKey(runId);
	const detailKey = (order: RunCaseOrder) =>
		orpc.testRuns.get.queryOptions({ input: { runId: order.runId } }).queryKey;
	const applyToCache = (order: RunCaseOrder) =>
		queryClient.setQueryData(detailKey(order), (detail) =>
			detail === undefined
				? undefined
				: { ...detail, cases: sortRunCases(detail.cases, order.runCaseIds) }
		);

	return useMutation({
		meta: { failureAction: "调整用例顺序" },
		mutationFn: (order: RunCaseOrder) =>
			client.testRuns.reorderCases(
				{ runCaseIds: [...order.runCaseIds], runId: order.runId },
				{ context: { keepalive: order.runCaseIds.length <= KEEPALIVE_MAX_IDS } }
			),
		mutationKey,
		onError: (_error, order) => {
			queryClient.invalidateQueries({ queryKey: detailKey(order) });
		},
		onMutate: applyToCache,
		onSettled: (_data, _error, order) => onSettled(order),
		onSuccess: (_data, order) => {
			const queryKey = detailKey(order);
			// 正在进行的请求可能返回保存前的顺序，这时才重新请求
			const refetching = queryClient.isFetching({ queryKey }) > 0;
			// 报告也按这个顺序显示：只标记为过期，下次打开时再请求
			queryClient.invalidateQueries({
				queryKey: orpc.testRuns.key(),
				refetchType: "none",
			});
			applyToCache(order);
			if (refetching) {
				queryClient.invalidateQueries({ queryKey });
			}
		},
		// 同一个测试任务的保存按顺序执行，最后的顺序最后保存
		scope: { id: mutationKey.join(":") },
	});
}
