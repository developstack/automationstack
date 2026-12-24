import type { StorageSettingsView } from "@automationstack/api/storage/settings-view";
import { useCallback } from "react";

import {
	MASKED_SECRET_PLACEHOLDER,
	SettingsSecretField,
} from "@/components/settings/settings-secret-field";
import { SettingsSection } from "@/components/settings/settings-section";
import { SettingsTextField } from "@/components/settings/settings-text-field";
import type {
	StorageSettingsFieldErrors,
	StorageSettingsFormValues,
	StorageTextFieldName,
} from "@/components/storage-settings/storage-settings-form-values";

export interface StorageOssFieldsProps {
	errors: StorageSettingsFieldErrors;
	onChange: (next: Partial<StorageSettingsFormValues>) => void;
	onToggleClearSecret: () => void;
	pending: boolean;
	values: StorageSettingsFormValues;
	view: StorageSettingsView;
}

type OssTextFieldName = Extract<
	StorageTextFieldName,
	| "ossAccessKeyId"
	| "ossBucket"
	| "ossKeyPrefix"
	| "ossPublicBaseUrl"
	| "ossRegion"
>;

interface TextFieldSpec {
	label: string;
	name: OssTextFieldName;
	placeholder: string;
	type: "text" | "url";
}

const CONNECTION_FIELDS: readonly TextFieldSpec[] = [
	{
		label: "地域 ID",
		name: "ossRegion",
		placeholder: "cn-hangzhou",
		type: "text",
	},
	{
		label: "Bucket",
		name: "ossBucket",
		placeholder: "automationstack",
		type: "text",
	},
	{
		label: "AccessKey ID",
		name: "ossAccessKeyId",
		placeholder: "",
		type: "text",
	},
];

const KEY_PREFIX_FIELD: TextFieldSpec = {
	label: "目录前缀（可选）",
	name: "ossKeyPrefix",
	placeholder: "testcases",
	type: "text",
};

const PUBLIC_BASE_URL_FIELD: TextFieldSpec = {
	label: "用例图片的公开基础地址（可选）",
	name: "ossPublicBaseUrl",
	placeholder: "https://img.example.cn",
	type: "url",
};

function useFieldChange(
	onChange: StorageOssFieldsProps["onChange"],
	name: StorageTextFieldName
): (value: string) => void {
	return useCallback(
		(value: string) => onChange({ [name]: value }),
		[name, onChange]
	);
}

function OssTextField({
	props,
	spec,
}: {
	props: StorageOssFieldsProps;
	spec: TextFieldSpec;
}) {
	const handleChange = useFieldChange(props.onChange, spec.name);
	return (
		<SettingsTextField
			error={props.errors[spec.name]}
			id={`storage-${spec.name}`}
			label={spec.label}
			onValueChange={handleChange}
			pending={props.pending}
			placeholder={spec.placeholder}
			type={spec.type}
			value={props.values[spec.name]}
		/>
	);
}

function secretHint(view: StorageSettingsView): string {
	if (!view.secretStorageAvailable) {
		return "服务端没有配置 SECRET_ENCRYPTION_KEY，不能保存密钥。";
	}
	return view.hasOssAccessKeySecret
		? "已保存。留空表示不修改。"
		: "在阿里云 RAM 控制台为一个 RAM 用户创建 AccessKey。这个用户只需要这个 Bucket 的读写权限。";
}

function OssSecretField({ props }: { props: StorageOssFieldsProps }) {
	const handleChange = useFieldChange(props.onChange, "ossAccessKeySecret");
	const stored = props.view.hasOssAccessKeySecret;
	return (
		<SettingsSecretField
			clearRequested={props.values.clearOssAccessKeySecret}
			error={props.errors.ossAccessKeySecret}
			hint={secretHint(props.view)}
			id="storage-ossAccessKeySecret"
			label="AccessKey Secret"
			onToggleClear={stored ? props.onToggleClearSecret : undefined}
			onValueChange={handleChange}
			pending={props.pending}
			placeholder={stored ? MASKED_SECRET_PLACEHOLDER : ""}
			storageBlocked={!props.view.secretStorageAvailable}
			value={props.values.ossAccessKeySecret}
		/>
	);
}

export function StorageOssFields(props: StorageOssFieldsProps) {
	return (
		<SettingsSection
			description="切换到别的存储后，这些值仍然保留，用于查看以前上传到 OSS 的文件。Bucket 必须允许本站的地址跨域上传（CORS：PUT 和 GET）。"
			headingId="storage-settings-oss-heading"
			title="阿里云 OSS"
		>
			{CONNECTION_FIELDS.map((spec) => (
				<OssTextField key={spec.name} props={props} spec={spec} />
			))}
			{props.view.ossEndpoint === null ? null : (
				<p className="text-muted-foreground text-xs">
					保存后使用的 Endpoint：<code>{props.view.ossEndpoint}</code>
				</p>
			)}
			<OssSecretField props={props} />
			<div className="flex flex-col gap-2">
				<OssTextField props={props} spec={KEY_PREFIX_FIELD} />
				<p className="text-muted-foreground text-xs">
					所有文件都存到 Bucket 的这个目录中。留空时从根目录开始存。已经上传到
					OSS 后再修改它，必须先把以前的文件移到新的目录，否则这些文件不能显示。
				</p>
			</div>
			<div className="flex flex-col gap-2">
				<OssTextField props={props} spec={PUBLIC_BASE_URL_FIELD} />
				<p className="text-muted-foreground text-xs">
					绑定到 Bucket 的自定义域名或 CDN
					域名，不要加目录前缀。设置后，用例图片使用不过期的公开链接；任何人拿到链接都可以看到图片。留空时使用
					15 分钟的签名链接。
				</p>
			</div>
		</SettingsSection>
	);
}
