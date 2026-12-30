import type { MailSettingsView } from "@automationstack/api/mail/settings";
import { Button } from "@automationstack/ui/components/button";

import { formatDateTime } from "@/components/cases/case-meta";
import { MailSecurityField } from "@/components/mail-settings/mail-security-field";
import { MailTestForm } from "@/components/mail-settings/mail-test-form";
import {
	type MailSettingsFormState,
	useMailSettingsForm,
} from "@/components/mail-settings/use-mail-settings-form";
import {
	MASKED_SECRET_PLACEHOLDER,
	SettingsSecretField,
} from "@/components/settings/settings-secret-field";
import { SettingsSection } from "@/components/settings/settings-section";
import { SettingsTextField } from "@/components/settings/settings-text-field";
import { StorageSettingsNotice } from "@/components/storage-settings/storage-settings-notice";

const DESCRIPTION =
	"平台用这个 SMTP 服务器发送邀请、验证邮箱和重置密码的邮件。保存前会先测试连接。";

const CREDENTIAL_PROBLEMS: Record<
	NonNullable<MailSettingsView["credentialProblem"]>,
	string
> = {
	"master-key-missing":
		"服务端没有配置 SECRET_ENCRYPTION_KEY，已保存的密码不能解密。配置这个环境变量后即可恢复。",
	undecryptable: "主密钥已更换，已保存的密码不能解密。请重新填写密码并保存。",
};

function lastChange({ settings }: MailSettingsView): string {
	if (settings === null) {
		return "还没有邮件设置，平台不能发送邮件。";
	}
	const by =
		settings.updatedByUsername === null
			? ""
			: `${settings.updatedByUsername} · `;
	return `最后修改：${by}${formatDateTime(settings.updatedAt)}`;
}

interface FieldsProps {
	form: MailSettingsFormState;
	view: MailSettingsView;
}

function ServerFields({ form }: Pick<FieldsProps, "form">) {
	const { changeText, errors, pending, values } = form;
	return (
		<>
			<SettingsTextField
				error={errors.host}
				id="mail-host"
				label="SMTP 服务器"
				onValueChange={changeText("host")}
				pending={pending}
				placeholder="smtp.example.com"
				type="text"
				value={values.host}
			/>
			<MailSecurityField
				onChange={form.changeSecurity}
				pending={pending}
				value={values.security}
			/>
			<SettingsTextField
				error={errors.port}
				id="mail-port"
				label="端口"
				onValueChange={changeText("port")}
				pending={pending}
				placeholder="465"
				type="text"
				value={values.port}
			/>
		</>
	);
}

function LoginFields({ form, view }: FieldsProps) {
	const { changeText, errors, pending, values } = form;
	const blocked = !view.secretStorageAvailable;
	return (
		<>
			<SettingsTextField
				error={errors.username}
				id="mail-username"
				label="用户名（可选）"
				onValueChange={changeText("username")}
				pending={pending}
				placeholder="服务器不需要登录时留空"
				type="text"
				value={values.username}
			/>
			<SettingsSecretField
				error={errors.password}
				hint={
					blocked
						? "服务端没有配置 SECRET_ENCRYPTION_KEY，不能保存密码。"
						: "密码加密保存。有些邮箱要求使用授权码，不能使用登录密码。"
				}
				id="mail-password"
				label="密码"
				onValueChange={changeText("password")}
				pending={pending}
				placeholder={
					view.hasPassword ? MASKED_SECRET_PLACEHOLDER : "密码或授权码"
				}
				storageBlocked={blocked}
				value={values.password}
			/>
		</>
	);
}

function SenderFields({ form }: Pick<FieldsProps, "form">) {
	const { changeText, errors, pending, values } = form;
	return (
		<>
			<SettingsTextField
				error={errors.fromAddress}
				id="mail-from-address"
				label="发件邮箱"
				onValueChange={changeText("fromAddress")}
				pending={pending}
				placeholder="noreply@example.com"
				type="email"
				value={values.fromAddress}
			/>
			<SettingsTextField
				error={errors.fromName}
				id="mail-from-name"
				label="发件人名称（可选）"
				onValueChange={changeText("fromName")}
				pending={pending}
				placeholder="测试用例平台"
				type="text"
				value={values.fromName}
			/>
		</>
	);
}

export function MailSettingsForm({ view }: { view: MailSettingsView }) {
	const form = useMailSettingsForm(view);
	return (
		<div className="flex flex-col gap-8">
			<form noValidate={true} onSubmit={form.handleSubmit}>
				<SettingsSection
					description={DESCRIPTION}
					headingId="mail-settings-heading"
					title="SMTP"
				>
					<p className="text-muted-foreground text-xs">{lastChange(view)}</p>
					{view.credentialProblem === null ? null : (
						<StorageSettingsNotice role="status" title="已保存的密码不可用">
							{CREDENTIAL_PROBLEMS[view.credentialProblem]}
						</StorageSettingsNotice>
					)}
					<ServerFields form={form} />
					<LoginFields form={form} view={view} />
					<SenderFields form={form} />
					{form.problem === null ? null : (
						<StorageSettingsNotice role="alert" title="没有保存">
							{form.problem}
						</StorageSettingsNotice>
					)}
					<div className="flex justify-end">
						<Button disabled={form.pending} type="submit">
							{form.pending ? "保存中…" : "保存"}
						</Button>
					</div>
				</SettingsSection>
			</form>
			{view.settings === null ? null : <MailTestForm />}
		</div>
	);
}
