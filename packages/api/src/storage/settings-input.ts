import { z } from "zod";

import { optionalText, secretUpdateSchema } from "../settings/input";

const MAX_URL_LENGTH = 512;
const MAX_BUCKET_LENGTH = 63;
const MAX_KEY_PREFIX_LENGTH = 128;
const MAX_REGION_LENGTH = 64;
const MAX_ACCESS_KEY_LENGTH = 256;
const MAX_SECRET_LENGTH = 512;

const secretSchema = secretUpdateSchema(
	z.string().trim().min(1).max(MAX_SECRET_LENGTH)
);

export const saveStorageSettingsSchema = z.object({
	backend: z.enum(["local", "r2", "oss"]),
	ossAccessKeyId: optionalText(MAX_ACCESS_KEY_LENGTH),
	ossAccessKeySecret: secretSchema,
	ossBucket: optionalText(MAX_BUCKET_LENGTH),
	ossKeyPrefix: optionalText(MAX_KEY_PREFIX_LENGTH),
	ossPublicBaseUrl: optionalText(MAX_URL_LENGTH),
	ossRegion: optionalText(MAX_REGION_LENGTH),
	publicBaseUrl: optionalText(MAX_URL_LENGTH),
	r2AccessKeyId: optionalText(MAX_ACCESS_KEY_LENGTH),
	r2Bucket: optionalText(MAX_BUCKET_LENGTH),
	r2Endpoint: optionalText(MAX_URL_LENGTH),
	r2SecretAccessKey: secretSchema,
});

export type SaveStorageSettingsInput = z.output<
	typeof saveStorageSettingsSchema
>;

export type CheckedStorageSettings =
	| { kind: "invalid"; message: string }
	| { kind: "ok"; input: SaveStorageSettingsInput };

export interface StorageSettingsCheckOptions {
	/** 数据库中已经保存了 OSS 的 AccessKey Secret。 */
	hasStoredOssSecret: boolean;
	/** 数据库中已经保存了 R2 的 Secret Access Key。 */
	hasStoredSecret: boolean;
	production: boolean;
}

const TRAILING_SLASHES = /\/+$/;
/** OSS 的地域 ID，例如 cn-hangzhou、ap-southeast-1。 */
export const OSS_REGION_PATTERN = /^[a-z]{2}-[a-z0-9-]+$/;
/** OSS 的 Bucket 名称：3 到 63 个小写字母、数字或短划线，开头和结尾不能是短划线。 */
export const OSS_BUCKET_PATTERN = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;

/**
 * OSS 的目录前缀，例如 testcases 或 team/testcases。每一级以字母、数字或下划线开头，
 * 所以不能写 . 或 ..。开头和结尾的 / 可以写，保存时去掉。
 */
export const OSS_KEY_PREFIX_PATTERN =
	/^\/*[A-Za-z0-9_][\w.-]*(?:\/[A-Za-z0-9_][\w.-]*)*\/*$/;
const OUTER_SLASHES = /^\/+|\/+$/g;

/** http(s) 地址，去掉末尾的 /。不是 http(s) 地址时返回 null。 */
function normalizeUrl(value: string, production: boolean): string | null {
	if (!URL.canParse(value)) {
		return null;
	}
	const url = new URL(value);
	const allowed = production ? ["https:"] : ["http:", "https:"];
	if (!allowed.includes(url.protocol) || url.search !== "" || url.hash !== "") {
		return null;
	}
	return value.replace(TRAILING_SLASHES, "");
}

type FieldCheck =
	| { kind: "invalid"; message: string }
	| { kind: "ok"; value: string | null };

function checkUrl(
	label: string,
	value: string | null,
	production: boolean
): FieldCheck {
	if (value === null) {
		return { kind: "ok", value: null };
	}
	const normalized = normalizeUrl(value, production);
	if (normalized === null) {
		const scheme = production ? "https" : "http 或 https";
		return {
			kind: "invalid",
			message: `${label}必须是 ${scheme} 地址，不能带查询参数`,
		};
	}
	return { kind: "ok", value: normalized };
}

function checkPattern(
	value: string | null,
	pattern: RegExp,
	message: string
): FieldCheck {
	if (value === null || pattern.test(value)) {
		return { kind: "ok", value };
	}
	return { kind: "invalid", message };
}

function hasSecret(
	update: SaveStorageSettingsInput["r2SecretAccessKey"],
	stored: boolean
): boolean {
	return update.kind === "set" || (update.kind === "keep" && stored);
}

function missingR2Field(
	input: SaveStorageSettingsInput,
	hasStoredSecret: boolean
): string | null {
	if (input.r2Endpoint === null) {
		return "Endpoint";
	}
	if (input.r2Bucket === null) {
		return "Bucket";
	}
	if (input.r2AccessKeyId === null) {
		return "Access Key ID";
	}
	return hasSecret(input.r2SecretAccessKey, hasStoredSecret)
		? null
		: "Secret Access Key";
}

function missingOssField(
	input: SaveStorageSettingsInput,
	hasStoredSecret: boolean
): string | null {
	if (input.ossRegion === null) {
		return "地域";
	}
	if (input.ossBucket === null) {
		return "Bucket";
	}
	if (input.ossAccessKeyId === null) {
		return "AccessKey ID";
	}
	return hasSecret(input.ossAccessKeySecret, hasStoredSecret)
		? null
		: "AccessKey Secret";
}

function missingFieldMessage(
	input: SaveStorageSettingsInput,
	options: StorageSettingsCheckOptions
): string | null {
	if (input.backend === "r2") {
		const missing = missingR2Field(input, options.hasStoredSecret);
		return missing === null
			? null
			: `存储方式是 Cloudflare R2 时，必须填写 ${missing}`;
	}
	if (input.backend === "oss") {
		const missing = missingOssField(input, options.hasStoredOssSecret);
		return missing === null
			? null
			: `存储方式是阿里云 OSS 时，必须填写 ${missing}`;
	}
	return null;
}

function checkKeyPrefix(value: string | null): FieldCheck {
	const checked = checkPattern(
		value,
		OSS_KEY_PREFIX_PATTERN,
		"OSS 的目录前缀只能包含字母、数字、点、下划线和短划线，用 / 分隔各级目录，例如 testcases"
	);
	return checked.kind === "ok" && checked.value !== null
		? { kind: "ok", value: checked.value.replace(OUTER_SLASHES, "") }
		: checked;
}

/** 需要检查格式的字段。值为空时总是通过。 */
function checkFormats(input: SaveStorageSettingsInput, production: boolean) {
	return {
		ossBucket: checkPattern(
			input.ossBucket,
			OSS_BUCKET_PATTERN,
			"OSS 的 Bucket 只能包含小写字母、数字和短划线，长度 3 到 63 个字符"
		),
		ossKeyPrefix: checkKeyPrefix(input.ossKeyPrefix),
		ossPublicBaseUrl: checkUrl(
			"OSS 的公开基础地址",
			input.ossPublicBaseUrl,
			production
		),
		ossRegion: checkPattern(
			input.ossRegion,
			OSS_REGION_PATTERN,
			"OSS 的地域必须是地域 ID，例如 cn-hangzhou"
		),
		publicBaseUrl: checkUrl("公开基础地址", input.publicBaseUrl, production),
		r2Endpoint: checkUrl("Endpoint ", input.r2Endpoint, production),
	};
}

/**
 * 检查存储设置的输入，并规范地址和目录前缀。选择的存储的连接字段都必须有值。
 * 没有选择的存储的字段可以不完整，它们只用于读取以前上传的文件。
 */
export function checkStorageSettingsInput(
	input: SaveStorageSettingsInput,
	options: StorageSettingsCheckOptions
): CheckedStorageSettings {
	const fields = checkFormats(input, options.production);
	const checked = { ...input };
	for (const [name, field] of Object.entries(fields) as [
		keyof typeof fields,
		FieldCheck,
	][]) {
		if (field.kind === "invalid") {
			return field;
		}
		checked[name] = field.value;
	}
	const missing = missingFieldMessage(checked, options);
	if (missing !== null) {
		return { kind: "invalid", message: missing };
	}
	return { input: checked, kind: "ok" };
}
