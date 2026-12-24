import type { StorageBackendId } from "@automationstack/db/schema/storage-settings";

import type { CredentialProblem, StoredSecret } from "../settings/secrets";

/** 配置来源：页面配置（数据库中有 storage_settings 行）或环境变量。 */
export type StorageSettingsSource = "database" | "env";

/** R2 的配置。字段可以不完整：页面可以只保存一部分，r2ConnectionOf 判断能否连接。 */
export interface R2Settings {
	accessKeyId: string | null;
	bucket: string | null;
	endpoint: string | null;
	/** 用例图片的公开基础地址（ADR-0003）。为 null 时，用例图片使用 R2 签名链接。 */
	publicBaseUrl: string | null;
	secretAccessKey: StoredSecret;
}

/** 阿里云 OSS 的配置。字段可以不完整，ossConnectionOf 判断能否连接。 */
export interface OssSettings {
	accessKeyId: string | null;
	accessKeySecret: StoredSecret;
	bucket: string | null;
	/** 文件的目录前缀，开头和结尾没有 /。为 null 时，文件从 Bucket 的根目录开始存。 */
	keyPrefix: string | null;
	/** 用例图片的公开基础地址：Bucket 的自定义域名或 CDN 域名。为 null 时，用例图片使用签名链接。 */
	publicBaseUrl: string | null;
	/** 地域 ID，例如 cn-hangzhou。 */
	region: string | null;
}

/** 当前生效的存储设置。只在服务端内存中使用，密钥是明文，不得返回前端。 */
export interface EffectiveStorageSettings {
	/** 新上传的文件写到哪里。已有的文件在哪里，由 object-storage 读取时判断。 */
	backend: StorageBackendId;
	credentialProblem: CredentialProblem | null;
	oss: OssSettings;
	r2: R2Settings;
	source: StorageSettingsSource;
	updatedAt: Date | null;
	updatedBy: string | null;
}

/** 可以连接的 R2 配置：每个必需字段都有值。 */
export interface R2Connection {
	accessKeyId: string;
	bucket: string;
	endpoint: string;
	publicBaseUrl: string | null;
	secretAccessKey: string;
}

export function r2ConnectionOf(r2: R2Settings): R2Connection | null {
	const { accessKeyId, bucket, endpoint } = r2;
	const secretAccessKey = r2.secretAccessKey.value;
	if (!(accessKeyId && bucket && endpoint && secretAccessKey)) {
		return null;
	}
	return {
		accessKeyId,
		bucket,
		endpoint,
		publicBaseUrl: r2.publicBaseUrl,
		secretAccessKey,
	};
}

/** 可以连接的 OSS 配置：每个必需字段都有值。 */
export interface OssConnection {
	accessKeyId: string;
	accessKeySecret: string;
	bucket: string;
	keyPrefix: string | null;
	publicBaseUrl: string | null;
	region: string;
}

export function ossConnectionOf(oss: OssSettings): OssConnection | null {
	const { accessKeyId, bucket, region } = oss;
	const accessKeySecret = oss.accessKeySecret.value;
	if (!(accessKeyId && bucket && region && accessKeySecret)) {
		return null;
	}
	return {
		accessKeyId,
		accessKeySecret,
		bucket,
		keyPrefix: oss.keyPrefix,
		publicBaseUrl: oss.publicBaseUrl,
		region,
	};
}

/**
 * OSS 的 S3 兼容 Endpoint（外网）。浏览器直接用签名地址上传，所以不能使用内网 Endpoint。
 * 见 https://help.aliyun.com/zh/oss/developer-reference/use-aws-sdks-to-access-oss
 */
export function ossEndpointOf(region: string): string {
	return `https://s3.oss-${region}.aliyuncs.com`;
}

/** 新上传的文件实际写到哪里。选择的存储的配置不完整（例如密钥不能解密）时，写到本地。 */
export function activeBackendOf(
	settings: EffectiveStorageSettings
): StorageBackendId {
	if (settings.backend === "r2" && r2ConnectionOf(settings.r2) !== null) {
		return "r2";
	}
	if (settings.backend === "oss" && ossConnectionOf(settings.oss) !== null) {
		return "oss";
	}
	return "local";
}
