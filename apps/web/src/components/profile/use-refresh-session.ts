import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { sessionQueryOptions } from "@/components/auth/use-session";
import { orpc } from "@/utils/orpc";

/** 修改自己的资料后，更新显示用户名和头像的数据。 */
export function useRefreshSession(): () => Promise<void> {
	const queryClient = useQueryClient();
	return useCallback(async () => {
		await Promise.all([
			queryClient.invalidateQueries({
				queryKey: sessionQueryOptions().queryKey,
			}),
			queryClient.invalidateQueries({ queryKey: orpc.projects.key() }),
			queryClient.invalidateQueries({ queryKey: orpc.users.key() }),
		]);
	}, [queryClient]);
}
