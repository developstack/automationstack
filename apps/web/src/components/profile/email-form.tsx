import { Button } from "@automationstack/ui/components/button";
import { useMutation, useQuery } from "@tanstack/react-query";
import { type FormEvent, type ReactNode, useCallback, useState } from "react";

import {
	sessionQueryOptions,
	useCurrentUser,
} from "@/components/auth/use-session";
import { PlatformUserField } from "@/components/platform-users/platform-user-field";
import { PlatformUserFormError } from "@/components/platform-users/platform-user-form-error";
import { validateEmail } from "@/components/platform-users/platform-user-meta";
import { orpc } from "@/utils/orpc";

/** 用户可能在另一个窗口打开验证链接，所以等待时定时读取自己的邮箱。 */
const VERIFICATION_POLL_MS = 5000;

function useEmailForm() {
	const user = useCurrentUser();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [submitted, setSubmitted] = useState(false);
	const request = useMutation(
		orpc.profile.requestEmailChange.mutationOptions({
			meta: { suppressErrorToast: true },
			onSuccess: () => {
				setPassword("");
				setSubmitted(false);
			},
		})
	);
	const sentTo = request.data?.email ?? null;
	const waiting = sentTo !== null && sentTo !== user.email;
	useQuery({
		...sessionQueryOptions(),
		refetchInterval: waiting ? VERIFICATION_POLL_MS : false,
	});
	const { mutate } = request;
	const emailError = validateEmail(email);
	const passwordError = password === "" ? "请输入当前密码" : null;
	const handleSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			setSubmitted(true);
			if (validateEmail(email) === null && password !== "") {
				mutate({ currentPassword: password, email });
			}
		},
		[email, mutate, password]
	);
	return {
		email,
		emailError: submitted ? emailError : null,
		error: request.error?.message,
		handleSubmit,
		password,
		passwordError: submitted ? passwordError : null,
		pending: request.isPending,
		setEmail,
		setPassword,
		waitingFor: waiting ? sentTo : null,
	};
}

/** 填写新邮箱并发送验证邮件。children 是「发送验证邮件」左边的按钮。 */
export function EmailForm({ children }: { children?: ReactNode }) {
	const form = useEmailForm();
	return (
		<form
			className="flex flex-col gap-4"
			noValidate={true}
			onSubmit={form.handleSubmit}
		>
			<PlatformUserField
				autoComplete="email"
				error={form.emailError}
				hint="验证链接发到这个邮箱"
				id="profile-email"
				label="新邮箱"
				onChange={form.setEmail}
				type="email"
				value={form.email}
			/>
			<PlatformUserField
				autoComplete="current-password"
				error={form.passwordError}
				hint="用于确认是你本人"
				id="profile-email-password"
				label="当前密码"
				onChange={form.setPassword}
				revealable={true}
				type="password"
				value={form.password}
			/>
			<PlatformUserFormError message={form.error} />
			<p className="text-xs empty:hidden" role="status">
				{form.waitingFor === null
					? null
					: `验证邮件已发送到 ${form.waitingFor}，60 分钟内有效。打开邮件中的链接后，邮箱才生效。没有收到时，1 分钟后可以重新发送。`}
			</p>
			<div className="flex flex-wrap justify-end gap-2">
				{children}
				<Button disabled={form.pending} type="submit">
					{form.pending ? "发送中…" : "发送验证邮件"}
				</Button>
			</div>
		</form>
	);
}
