import type { MailSettingsView } from "@automationstack/api/mail/settings";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useCallback, useState } from "react";
import { toast } from "sonner";

import {
	DEFAULT_PORTS,
	hasMailSettingsError,
	initialMailSettingsValues,
	type MailSecurityValue,
	type MailTextField,
	NO_MAIL_SETTINGS_ERRORS,
	toMailSettingsSaveInput,
	validateMailSettings,
} from "@/components/mail-settings/mail-settings-form-values";
import { failureMessage } from "@/utils/failure-message";
import { orpc } from "@/utils/orpc";

function useMailSettingsValues(view: MailSettingsView) {
	const [values, setValues] = useState(() => initialMailSettingsValues(view));
	const changeText = useCallback(
		(field: MailTextField) => (value: string) =>
			setValues((current) => ({ ...current, [field]: value })),
		[]
	);
	const changeSecurity = useCallback(
		(security: MailSecurityValue) =>
			setValues((current) => ({
				...current,
				port: DEFAULT_PORTS[security],
				security,
			})),
		[]
	);
	return { changeSecurity, changeText, setValues, values };
}

export function useMailSettingsForm(view: MailSettingsView) {
	const queryClient = useQueryClient();
	const { changeSecurity, changeText, setValues, values } =
		useMailSettingsValues(view);
	const [submitted, setSubmitted] = useState(false);
	const errors = validateMailSettings(values, view);
	const save = useMutation(
		orpc.mailSettings.save.mutationOptions({
			// 错误显示在保存按钮上方，不用 toast。
			meta: { suppressErrorToast: true },
			onSuccess: (next) => {
				queryClient.setQueryData(orpc.mailSettings.get.queryKey(), next);
				toast.success("已保存邮件设置");
				setSubmitted(false);
				setValues(initialMailSettingsValues(next));
			},
		})
	);
	const { mutate } = save;

	const handleSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			setSubmitted(true);
			if (!hasMailSettingsError(errors)) {
				mutate(toMailSettingsSaveInput(values));
			}
		},
		[errors, mutate, values]
	);

	return {
		changeSecurity,
		changeText,
		errors: submitted ? errors : NO_MAIL_SETTINGS_ERRORS,
		handleSubmit,
		pending: save.isPending,
		problem: save.error === null ? null : failureMessage(undefined, save.error),
		values,
	};
}

export type MailSettingsFormState = ReturnType<typeof useMailSettingsForm>;
