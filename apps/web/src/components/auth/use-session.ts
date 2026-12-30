import type { PublicUser } from "@automationstack/db/schema/users";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { orpc } from "@/utils/orpc";

/** 当前登录的用户。emailRequired：必须先补充邮箱才能使用平台。 */
export type SessionUser = PublicUser & { emailRequired: boolean };

export function sessionQueryOptions() {
	return orpc.auth.me.queryOptions();
}

export function useSession(): {
	isPending: boolean;
	user: SessionUser | null;
} {
	const query = useQuery(sessionQueryOptions());
	return { isPending: query.isPending, user: query.data ?? null };
}

export function useCurrentUser(): SessionUser {
	const { user } = useSession();
	if (user === null) {
		throw new Error("useCurrentUser 必须在登录闸门内使用");
	}
	return user;
}

export function useResetSessionCache(): () => Promise<void> {
	const queryClient = useQueryClient();
	return useCallback(async () => {
		queryClient.clear();
		await queryClient.invalidateQueries();
		await queryClient.ensureQueryData(sessionQueryOptions());
	}, [queryClient]);
}
