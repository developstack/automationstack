import { Button } from "@automationstack/ui/components/button";
import type { UseQueryResult } from "@tanstack/react-query";
import { type ReactNode, useCallback } from "react";

import { AuthCard, BackToLogin } from "@/components/auth/auth-card";
import Loader from "@/components/loader";
import { NETWORK_FAILURE_REASON } from "@/utils/failure-message";

interface LinkGateProps<T> {
	children: (data: T) => ReactNode;
	/** 链接不能使用时的说明。 */
	invalidDescription: string;
	/** 检查链接的查询。结果为 null 表示链接不能使用。 */
	query: UseQueryResult<T | null>;
}

/** 先检查邮件链接，链接可以使用时才显示表单。 */
export function LinkGate<T>({
	children,
	invalidDescription,
	query,
}: LinkGateProps<T>) {
	const { data, isPending, refetch } = query;
	const retry = useCallback(() => {
		refetch();
	}, [refetch]);

	if (isPending) {
		return (
			<div role="status">
				<Loader />
				<span className="sr-only">正在检查链接</span>
			</div>
		);
	}
	if (data === undefined) {
		return (
			<AuthCard description={NETWORK_FAILURE_REASON} title="不能检查链接">
				<div className="flex justify-end">
					<Button onClick={retry} type="button">
						重试
					</Button>
				</div>
			</AuthCard>
		);
	}
	if (data === null) {
		return (
			<AuthCard description={invalidDescription} title="链接不能使用">
				<div className="flex justify-end">
					<BackToLogin />
				</div>
			</AuthCard>
		);
	}
	return children(data);
}
