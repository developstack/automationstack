import { Button, buttonVariants } from "@automationstack/ui/components/button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useCallback } from "react";

import { AuthCard } from "@/components/auth/auth-card";
import { LinkGate } from "@/components/auth/link-gate";
import { sessionQueryOptions } from "@/components/auth/use-session";
import { PlatformUserFormError } from "@/components/platform-users/platform-user-form-error";
import { orpc } from "@/utils/orpc";

interface VerifyEmailCardProps {
	email: string;
	token: string;
	username: string;
}

/** 点击按钮后才使用链接：有的邮件服务会自动打开邮件中的链接。 */
function VerifyEmailCard({ email, token, username }: VerifyEmailCardProps) {
	const queryClient = useQueryClient();
	const confirm = useMutation(
		orpc.profile.confirmEmail.mutationOptions({
			meta: { suppressErrorToast: true },
			onSuccess: () =>
				queryClient.invalidateQueries({
					queryKey: sessionQueryOptions().queryKey,
				}),
		})
	);
	const { mutate } = confirm;
	const handleConfirm = useCallback(() => mutate({ token }), [mutate, token]);

	if (confirm.isSuccess) {
		return (
			<AuthCard
				description={`${email} 已经是账号「${username}」的邮箱。`}
				title="邮箱已验证"
			>
				<div className="flex justify-end">
					<Link className={buttonVariants()} to="/projects">
						进入平台
					</Link>
				</div>
			</AuthCard>
		);
	}
	return (
		<AuthCard
			description={`把 ${email} 设为账号「${username}」的邮箱。`}
			title="验证邮箱"
		>
			<div className="flex flex-col gap-4">
				<PlatformUserFormError message={confirm.error?.message} />
				<div className="flex justify-end">
					<Button
						disabled={confirm.isPending}
						onClick={handleConfirm}
						type="button"
					>
						{confirm.isPending ? "验证中…" : "确认"}
					</Button>
				</div>
			</div>
		</AuthCard>
	);
}

export function VerifyEmailPanel({ token }: { token: string }) {
	const query = useQuery(
		orpc.profile.previewEmail.queryOptions({
			input: { token },
			staleTime: Number.POSITIVE_INFINITY,
		})
	);
	return (
		<LinkGate
			invalidDescription="验证链接已过期、已使用，或已被新链接替换。登录后重新发送验证邮件。"
			query={query}
		>
			{({ email, username }) => (
				<VerifyEmailCard email={email} token={token} username={username} />
			)}
		</LinkGate>
	);
}
