import type { QueryClient } from "@tanstack/react-query";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";

import { sessionQueryOptions } from "@/components/auth/use-session";
import {
	accountSetupRedirect,
	setAccountSetupRequiredHandler,
} from "@/utils/account-setup";
import { isPublicPathname } from "@/utils/public-pages";
import {
	LOGIN_PATHNAME,
	notifySessionExpired,
	resetSessionExpiredNotice,
	setSessionExpiredHandler,
} from "@/utils/session-expiry";

type AppRouterInstance = ReturnType<typeof useRouter>;

async function redirectToLogin(
	router: AppRouterInstance,
	queryClient: QueryClient
): Promise<void> {
	const { href, pathname } = router.state.location;
	if (isPublicPathname(pathname)) {
		return;
	}
	queryClient.setQueryData(sessionQueryOptions().queryKey, null);
	await router.navigate({
		replace: true,
		search: { redirect: href },
		to: LOGIN_PATHNAME,
	});
	queryClient.clear();
}

async function redirectToAccountSetup(
	router: AppRouterInstance,
	queryClient: QueryClient
): Promise<void> {
	const user = await queryClient.fetchQuery({
		...sessionQueryOptions(),
		staleTime: 0,
	});
	const target =
		user === null
			? null
			: accountSetupRedirect(user, router.state.location.pathname);
	if (target !== null) {
		await router.navigate({ replace: true, to: target });
	}
}

export type SessionGateState = "ready" | "waiting";

export function useSessionGate(): SessionGateState {
	const router = useRouter();
	const queryClient = useQueryClient();
	const pathname = useRouterState({
		select: (state) => state.location.pathname,
	});
	const session = useQuery(sessionQueryOptions());

	useEffect(() => {
		setSessionExpiredHandler(() => {
			redirectToLogin(router, queryClient).catch(resetSessionExpiredNotice);
		});
		setAccountSetupRequiredHandler(() =>
			redirectToAccountSetup(router, queryClient)
		);
		return () => {
			setSessionExpiredHandler(null);
			setAccountSetupRequiredHandler(null);
		};
	}, [queryClient, router]);

	const expired = session.isSuccess && session.data === null;

	useEffect(() => {
		if (session.data) {
			resetSessionExpiredNotice();
			return;
		}
		if (expired && !isPublicPathname(pathname)) {
			notifySessionExpired();
		}
	}, [expired, pathname, session.data]);

	return session.data ? "ready" : "waiting";
}
