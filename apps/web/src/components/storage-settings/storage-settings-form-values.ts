import {
	OSS_BUCKET_PATTERN,
	OSS_KEY_PREFIX_PATTERN,
	OSS_REGION_PATTERN,
	type SaveStorageSettingsInput,
} from "@automationstack/api/storage/settings-input";
import type { StorageSettingsView } from "@automationstack/api/storage/settings-view";

import { formatDateTime } from "@/components/cases/case-meta";

export type StorageBackendValue = StorageSettingsView["backend"];

export interface StorageSettingsFormValues {
	backend: StorageBackendValue;
	/** 为 true 时，保存会清空已保存的 OSS AccessKey Secret。 */
	clearOssAccessKeySecret: boolean;
	/** 为 true 时，保存会清空已保存的 R2 Secret Access Key。 */
	clearSecretAccessKey: boolean;
	ossAccessKeyId: string;
	/** 新的 OSS AccessKey Secret。为空表示保留已保存的值。 */
	ossAccessKeySecret: string;
	ossBucket: string;
	ossKeyPrefix: string;
	ossPublicBaseUrl: string;
	ossRegion: string;
	publicBaseUrl: string;
	r2AccessKeyId: string;
	r2Bucket: string;
	r2Endpoint: string;
	/** 新的 Secret Access Key。为空表示保留已保存的值。 */
	r2SecretAccessKey: string;
}

/** 表单中可以填写文字的字段。 */
export type StorageTextFieldName = Exclude<
	keyof StorageSettingsFormValues,
	"backend" | "clearOssAccessKeySecret" | "clearSecretAccessKey"
>;

export type StorageSettingsFieldErrors = Record<
	StorageTextFieldName,
	string | null
>;

export const NO_STORAGE_SETTINGS_ERRORS: StorageSettingsFieldErrors = {
	ossAccessKeyId: null,
	ossAccessKeySecret: null,
	ossBucket: null,
	ossKeyPrefix: null,
	ossPublicBaseUrl: null,
	ossRegion: null,
	publicBaseUrl: null,
	r2AccessKeyId: null,
	r2Bucket: null,
	r2Endpoint: null,
	r2SecretAccessKey: null,
};

export const BACKEND_LABELS: Record<StorageBackendValue, string> = {
	local: "服务器本地",
	oss: "阿里云 OSS",
	r2: "Cloudflare R2",
};

export const SOURCE_LABELS: Record<StorageSettingsView["source"], string> = {
	database: "页面配置",
	env: "环境变量",
};

export const SOURCE_NOTES: Record<StorageSettingsView["source"], string> = {
	database: "存储设置已在本页面保存过。之后修改环境变量 R2_* 不再生效。",
	env: "现在使用环境变量中的值：R2_* 完整时使用 R2，否则使用服务器本地。在本页面保存一次后，服务改用页面配置。",
};

export function initialStorageSettingsValues(
	view: StorageSettingsView
): StorageSettingsFormValues {
	return {
		backend: view.backend,
		clearOssAccessKeySecret: false,
		clearSecretAccessKey: false,
		ossAccessKeyId: view.ossAccessKeyId ?? "",
		ossAccessKeySecret: "",
		ossBucket: view.ossBucket ?? "",
		ossKeyPrefix: view.ossKeyPrefix ?? "",
		ossPublicBaseUrl: view.ossPublicBaseUrl ?? "",
		ossRegion: view.ossRegion ?? "",
		publicBaseUrl: view.publicBaseUrl ?? "",
		r2AccessKeyId: view.r2AccessKeyId ?? "",
		r2Bucket: view.r2Bucket ?? "",
		r2Endpoint: view.r2Endpoint ?? "",
		r2SecretAccessKey: "",
	};
}

function nullIfBlank(value: string): string | null {
	const trimmed = value.trim();
	return trimmed === "" ? null : trimmed;
}

function secretUpdate(
	newValue: string,
	clear: boolean
): SaveStorageSettingsInput["r2SecretAccessKey"] {
	if (clear) {
		return { kind: "clear" };
	}
	const value = newValue.trim();
	return value === "" ? { kind: "keep" } : { kind: "set", value };
}

export function toStorageSettingsSaveInput(
	values: StorageSettingsFormValues
): SaveStorageSettingsInput {
	return {
		backend: values.backend,
		ossAccessKeyId: nullIfBlank(values.ossAccessKeyId),
		ossAccessKeySecret: secretUpdate(
			values.ossAccessKeySecret,
			values.clearOssAccessKeySecret
		),
		ossBucket: nullIfBlank(values.ossBucket),
		ossKeyPrefix: nullIfBlank(values.ossKeyPrefix),
		ossPublicBaseUrl: nullIfBlank(values.ossPublicBaseUrl),
		ossRegion: nullIfBlank(values.ossRegion),
		publicBaseUrl: nullIfBlank(values.publicBaseUrl),
		r2AccessKeyId: nullIfBlank(values.r2AccessKeyId),
		r2Bucket: nullIfBlank(values.r2Bucket),
		r2Endpoint: nullIfBlank(values.r2Endpoint),
		r2SecretAccessKey: secretUpdate(
			values.r2SecretAccessKey,
			values.clearSecretAccessKey
		),
	};
}

function urlError(value: string): string | null {
	const trimmed = value.trim();
	if (trimmed === "") {
		return null;
	}
	if (!URL.canParse(trimmed)) {
		return "必须是完整的地址，例如 https://example.com";
	}
	const { protocol } = new URL(trimmed);
	return protocol === "http:" || protocol === "https:"
		? null
		: "必须是 http 或 https 地址";
}

function patternError(
	value: string,
	pattern: RegExp,
	message: string
): string | null {
	const trimmed = value.trim();
	return trimmed === "" || pattern.test(trimmed) ? null : message;
}

/** 选择的存储的连接字段必须填写。 */
function requiredError(
	values: StorageSettingsFormValues,
	backend: StorageBackendValue,
	value: string
): string | null {
	return values.backend === backend && value.trim() === "" ? "必须填写" : null;
}

function secretMissing(
	values: StorageSettingsFormValues,
	backend: StorageBackendValue,
	secret: { clear: boolean; stored: boolean; value: string }
): string | null {
	const missing =
		values.backend === backend &&
		secret.value.trim() === "" &&
		(secret.clear || !secret.stored);
	return missing ? "必须填写" : null;
}

function ossFieldErrors(
	values: StorageSettingsFormValues,
	view: StorageSettingsView
) {
	return {
		ossAccessKeyId: requiredError(values, "oss", values.ossAccessKeyId),
		ossAccessKeySecret: secretMissing(values, "oss", {
			clear: values.clearOssAccessKeySecret,
			stored: view.hasOssAccessKeySecret,
			value: values.ossAccessKeySecret,
		}),
		ossBucket:
			requiredError(values, "oss", values.ossBucket) ??
			patternError(
				values.ossBucket,
				OSS_BUCKET_PATTERN,
				"只能包含小写字母、数字和短划线，长度 3 到 63 个字符"
			),
		ossKeyPrefix: patternError(
			values.ossKeyPrefix,
			OSS_KEY_PREFIX_PATTERN,
			"只能包含字母、数字、点、下划线和短划线，用 / 分隔各级目录"
		),
		ossPublicBaseUrl: urlError(values.ossPublicBaseUrl),
		ossRegion:
			requiredError(values, "oss", values.ossRegion) ??
			patternError(
				values.ossRegion,
				OSS_REGION_PATTERN,
				"填写地域 ID，例如 cn-hangzhou"
			),
	};
}

/**
 * 页面中的检查。服务端做相同的检查，并在保存前测试远程存储的连接。
 * 没有选择的存储的字段可以不填。
 */
export function validateStorageSettingsForm(
	values: StorageSettingsFormValues,
	view: StorageSettingsView
): StorageSettingsFieldErrors {
	return {
		...ossFieldErrors(values, view),
		publicBaseUrl: urlError(values.publicBaseUrl),
		r2AccessKeyId: requiredError(values, "r2", values.r2AccessKeyId),
		r2Bucket: requiredError(values, "r2", values.r2Bucket),
		r2Endpoint:
			requiredError(values, "r2", values.r2Endpoint) ??
			urlError(values.r2Endpoint),
		r2SecretAccessKey: secretMissing(values, "r2", {
			clear: values.clearSecretAccessKey,
			stored: view.hasSecretAccessKey,
			value: values.r2SecretAccessKey,
		}),
	};
}

export function hasStorageSettingsError(
	errors: StorageSettingsFieldErrors
): boolean {
	return Object.values(errors).some((error) => error !== null);
}

export function lastChangeLabel(view: StorageSettingsView): string {
	if (view.source === "env" || view.updatedAt === null) {
		return "没有记录";
	}
	const at = formatDateTime(view.updatedAt);
	return view.updatedByUsername === null
		? at
		: `${view.updatedByUsername} · ${at}`;
}
