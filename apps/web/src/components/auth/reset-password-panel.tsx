import { Button } from "@automationstack/ui/components/button";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { type FormEvent, useCallback, useState } from "react";
import { toast } from "sonner";

import { AuthCard } from "@/components/auth/auth-card";
import { LinkGate } from "@/components/auth/link-gate";
import { NewPasswordFields } from "@/components/auth/new-password-fields";
import { useNewPassword } from "@/components/auth/use-new-password";
import { useResetSessionCache } from "@/components/auth/use-session";
import { PlatformUserFormError } from "@/components/platform-users/platform-user-form-error";
import { failureMessage } from "@/utils/failure-message";
import { orpc } from "@/utils/orpc";
import { LOGIN_PATHNAME } from "@/utils/session-expiry";

function useResetPassword(token: string) {
	const router = useRouter();
	const resetCache = useResetSessionCache();
	const { fields, valid } = useNewPassword();
	const [submitted, setSubmitted] = useState(false);
	const reset = useMutation(
		orpc.passwordReset.reset.mutationOptions({
			meta: { suppressErrorToast: true },
			onSuccess: async () => {
				toast.success("密码已重置，请用新密码登录");
				// 这个浏览器以前的会话也失效了，所以重新读取登录状态。
				await resetCache();
				await router.navigate({ replace: true, to: LOGIN_PATHNAME });
			},
		})
	);
	const { mutate } = reset;
	const { password } = fields.value;
	const handleSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			setSubmitted(true);
			if (valid) {
				mutate({ password, token });
			}
		},
		[mutate, password, token, valid]
	);
	return { fields, handleSubmit, reset, submitted };
}

function ResetPasswordForm({
	token,
	username,
}: {
	token: string;
	username: string;
}) {
	const { fields, handleSubmit, reset, submitted } = useResetPassword(token);

	return (
		<AuthCard
			description={`为账号「${username}」设置新密码。其他设备上的登录会失效。`}
			title="重置密码"
		>
			<form
				className="flex flex-col gap-4"
				noValidate={true}
				onSubmit={handleSubmit}
			>
				<input
					autoComplete="username"
					hidden={true}
					readOnly={true}
					value={username}
				/>
				<NewPasswordFields {...fields} showErrors={submitted} />
				<PlatformUserFormError
					message={
						reset.error === null
							? undefined
							: failureMessage(undefined, reset.error)
					}
				/>
				<div className="flex justify-end">
					<Button disabled={reset.isPending} type="submit">
						{reset.isPending ? "保存中…" : "重置密码"}
					</Button>
				</div>
			</form>
		</AuthCard>
	);
}

export function ResetPasswordPanel({ token }: { token: string }) {
	const query = useQuery(
		orpc.passwordReset.preview.queryOptions({
			input: { token },
			staleTime: Number.POSITIVE_INFINITY,
		})
	);
	return (
		<LinkGate
			invalidDescription="重置链接已过期、已使用，或已被新链接替换。在登录页点击「忘记密码？」重新申请。"
			query={query}
		>
			{({ username }) => (
				<ResetPasswordForm token={token} username={username} />
			)}
		</LinkGate>
	);
}
