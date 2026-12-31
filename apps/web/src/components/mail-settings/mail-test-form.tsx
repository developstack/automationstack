import { Button } from "@automationstack/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useCallback, useState } from "react";
import { toast } from "sonner";
import { validateEmail } from "@/components/platform-users/platform-user-meta";
import { SettingsSection } from "@/components/settings/settings-section";
import { SettingsTextField } from "@/components/settings/settings-text-field";
import { failureMessage } from "@/utils/failure-message";
import { orpc } from "@/utils/orpc";

function useSendTestMail() {
	return useMutation(
		orpc.mailSettings.sendTest.mutationOptions({
			meta: { suppressErrorToast: true },
			onSuccess: () => toast.success("测试邮件已发送，请检查收件箱"),
		})
	);
}

/** 用已保存的邮件设置发送一封测试邮件。 */
export function MailTestForm() {
	const [to, setTo] = useState("");
	const [submitted, setSubmitted] = useState(false);
	const send = useSendTestMail();
	const { mutate } = send;
	const handleSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			setSubmitted(true);
			if (validateEmail(to) === null) {
				mutate({ to });
			}
		},
		[mutate, to]
	);
	const fieldError = submitted ? validateEmail(to) : null;
	const sendError =
		send.error === null ? null : failureMessage(undefined, send.error);

	return (
		<SettingsSection
			description="用已保存的设置发送。没有保存的修改不生效。"
			headingId="mail-test-heading"
			title="发送测试邮件"
		>
			<form
				className="flex flex-col gap-4"
				noValidate={true}
				onSubmit={handleSubmit}
			>
				<SettingsTextField
					error={fieldError ?? sendError}
					id="mail-test-to"
					label="收件邮箱"
					onValueChange={setTo}
					pending={send.isPending}
					placeholder="you@example.com"
					type="email"
					value={to}
				/>
				<div className="flex justify-end">
					<Button disabled={send.isPending} type="submit" variant="outline">
						{send.isPending ? "发送中…" : "发送测试邮件"}
					</Button>
				</div>
			</form>
		</SettingsSection>
	);
}
