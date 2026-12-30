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
import { PlatformUserField } from "@/components/platform-users/platform-user-field";
import { PlatformUserFormError } from "@/components/platform-users/platform-user-form-error";
import {
	USERNAME_HINT,
	validateUsername,
} from "@/components/platform-users/platform-user-meta";
import { failureMessage } from "@/utils/failure-message";
import { orpc } from "@/utils/orpc";

function useAcceptInvitation() {
	const router = useRouter();
	const resetCache = useResetSessionCache();
	return useMutation(
		orpc.userInvitations.accept.mutationOptions({
			meta: { suppressErrorToast: true },
			onSuccess: async (user) => {
				toast.success(`账号「${user.username}」已创建`);
				await resetCache();
				await router.navigate({ replace: true, to: "/projects" });
			},
		})
	);
}

function useAcceptInvitationForm(token: string) {
	const accept = useAcceptInvitation();
	const [username, setUsername] = useState("");
	const { fields, valid } = useNewPassword();
	const [submitted, setSubmitted] = useState(false);
	const { mutate } = accept;
	const { password } = fields.value;
	const usernameError = validateUsername(username);
	const handleSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			setSubmitted(true);
			if (valid && usernameError === null) {
				mutate({ password, token, username: username.trim() });
			}
		},
		[mutate, password, token, username, usernameError, valid]
	);
	return {
		accept,
		fields,
		handleSubmit,
		setUsername,
		submitted,
		username,
		usernameError,
	};
}

function AcceptInvitationForm({
	email,
	token,
}: {
	email: string;
	token: string;
}) {
	const form = useAcceptInvitationForm(token);
	const { accept, fields, submitted } = form;

	return (
		<AuthCard
			description={`为 ${email} 创建账号。以后用用户名和密码登录。`}
			title="接受邀请"
		>
			<form
				className="flex flex-col gap-4"
				noValidate={true}
				onSubmit={form.handleSubmit}
			>
				<PlatformUserField
					autoComplete="username"
					error={submitted ? form.usernameError : null}
					hint={USERNAME_HINT}
					id="accept-invitation-username"
					label="用户名"
					onChange={form.setUsername}
					value={form.username}
				/>
				<NewPasswordFields {...fields} showErrors={submitted} />
				<PlatformUserFormError
					message={
						accept.error === null
							? undefined
							: failureMessage(undefined, accept.error)
					}
				/>
				<div className="flex justify-end">
					<Button disabled={accept.isPending} type="submit">
						{accept.isPending ? "创建中…" : "创建账号并登录"}
					</Button>
				</div>
			</form>
		</AuthCard>
	);
}

export function AcceptInvitationPanel({ token }: { token: string }) {
	const query = useQuery(
		orpc.userInvitations.preview.queryOptions({
			input: { token },
			staleTime: Number.POSITIVE_INFINITY,
		})
	);
	return (
		<LinkGate
			invalidDescription="邀请链接已过期、已使用，或已被撤销。请联系管理员重新邀请。"
			query={query}
		>
			{({ email }) => <AcceptInvitationForm email={email} token={token} />}
		</LinkGate>
	);
}
