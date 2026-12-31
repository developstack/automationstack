import { Button } from "@automationstack/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useCallback, useState } from "react";

import { AuthCard, BackToLogin } from "@/components/auth/auth-card";
import { PlatformUserField } from "@/components/platform-users/platform-user-field";
import { PlatformUserFormError } from "@/components/platform-users/platform-user-form-error";
import { validateEmail } from "@/components/platform-users/platform-user-meta";
import { failureMessage } from "@/utils/failure-message";
import { orpc } from "@/utils/orpc";

const TITLE = "忘记密码";

function useResetRequest() {
	const [email, setEmail] = useState("");
	const [submitted, setSubmitted] = useState(false);
	const request = useMutation(
		orpc.passwordReset.request.mutationOptions({
			meta: { suppressErrorToast: true },
		})
	);
	const { mutate } = request;
	const handleSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			setSubmitted(true);
			if (validateEmail(email) === null) {
				mutate({ email });
			}
		},
		[email, mutate]
	);
	return { email, handleSubmit, request, setEmail, submitted };
}

function ResetMailSent() {
	return (
		<AuthCard
			description="如果这个邮箱有账号，你会收到重置密码的邮件。链接 60 分钟内有效。没有收到时，检查垃圾邮件，或联系管理员。"
			title="邮件已发送"
		>
			<div className="flex justify-end">
				<BackToLogin />
			</div>
		</AuthCard>
	);
}

/** 申请重置链接。不说明邮箱有没有账号，防止别人用这个页面查询账号。 */
export function ForgotPasswordForm() {
	const { email, handleSubmit, request, setEmail, submitted } =
		useResetRequest();

	if (request.isSuccess) {
		return <ResetMailSent />;
	}
	return (
		<AuthCard
			description="输入账号的邮箱，我们发送重置密码的链接。账号没有邮箱时，联系管理员。"
			title={TITLE}
		>
			<form
				className="flex flex-col gap-4"
				noValidate={true}
				onSubmit={handleSubmit}
			>
				<PlatformUserField
					autoComplete="email"
					error={submitted ? validateEmail(email) : null}
					hint="管理员为你的账号登记的邮箱"
					id="forgot-password-email"
					label="邮箱"
					onChange={setEmail}
					type="email"
					value={email}
				/>
				<PlatformUserFormError
					message={
						request.error === null
							? undefined
							: failureMessage(undefined, request.error)
					}
				/>
				<div className="flex justify-end gap-2">
					<BackToLogin />
					<Button disabled={request.isPending} type="submit">
						{request.isPending ? "发送中…" : "发送链接"}
					</Button>
				</div>
			</form>
		</AuthCard>
	);
}
