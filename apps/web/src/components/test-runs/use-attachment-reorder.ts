import { useMutation, useQueryClient } from "@tanstack/react-query";

import { applyStepOrder } from "@/components/test-runs/run-step-attachment-items";
import { client, orpc } from "@/utils/orpc";

/** 一个步骤的全部实际附件，按新的顺序。 */
export interface StepOrder {
	orderedIds: string[];
	stepId: string;
}

/** 保存实际附件的顺序。列表先显示新的顺序；保存失败时恢复为服务端的顺序。 */
export function useReorderStepAttachments(runCaseId: string) {
	const queryClient = useQueryClient();
	const { queryKey } = orpc.testRunAttachments.list.queryOptions({
		input: { runCaseId },
	});
	const mutationKey = ["testRunStepAttachmentReorder", runCaseId];
	return useMutation({
		meta: { failureAction: "调整实际附件的顺序" },
		mutationFn: (order: StepOrder) =>
			client.testRunAttachments.reorder({ ...order, runCaseId }),
		mutationKey,
		onMutate: async ({ orderedIds, stepId }) => {
			await queryClient.cancelQueries({ queryKey });
			queryClient.setQueryData(queryKey, (list) =>
				list === undefined
					? undefined
					: applyStepOrder(list, stepId, orderedIds)
			);
		},
		// 连续拖动时，只在最后一次保存后刷新，所以列表不会短暂地回到前一次的顺序
		onSettled: () =>
			queryClient.isMutating({ mutationKey }) === 1
				? queryClient.invalidateQueries({
						queryKey: orpc.testRunAttachments.key(),
					})
				: undefined,
		// 同一条用例的保存按顺序执行，最后一次拖动的顺序最后保存
		scope: { id: mutationKey.join(":") },
	});
}
