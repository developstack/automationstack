import type { StorageBackendId } from "@automationstack/db/schema/storage-settings";
import { localStorageRoot } from "../lib/local-storage";
import { usernameOf } from "../settings/actor";
import {
	type CredentialProblem,
	isSecretStorageAvailable,
} from "../settings/secrets";
import {
	activeBackendOf,
	type EffectiveStorageSettings,
	ossEndpointOf,
	type StorageSettingsSource,
} from "./settings-model";

/** 存储设置页面的数据。不包含密钥的值，只说明密钥是否已设置。 */
export interface StorageSettingsView {
	/** 新上传的文件实际写到哪里。选择的存储不能使用时，这里是 local。 */
	activeBackend: StorageBackendId;
	backend: StorageBackendId;
	credentialProblem: CredentialProblem | null;
	/** OSS 的 AccessKey Secret 是否已保存。 */
	hasOssAccessKeySecret: boolean;
	/** R2 的 Secret Access Key 是否已保存。 */
	hasSecretAccessKey: boolean;
	/** server 上本地存储的目录（环境变量 FILE_STORAGE_DIR）。页面不能修改。 */
	localDirectory: string;
	ossAccessKeyId: string | null;
	ossBucket: string | null;
	/** 由地域得出的 OSS Endpoint。没有地域时为 null。 */
	ossEndpoint: string | null;
	ossKeyPrefix: string | null;
	ossPublicBaseUrl: string | null;
	ossRegion: string | null;
	publicBaseUrl: string | null;
	r2AccessKeyId: string | null;
	r2Bucket: string | null;
	r2Endpoint: string | null;
	secretStorageAvailable: boolean;
	source: StorageSettingsSource;
	updatedAt: Date | null;
	updatedByUsername: string | null;
}

export async function toStorageSettingsView(
	settings: EffectiveStorageSettings
): Promise<StorageSettingsView> {
	return {
		activeBackend: activeBackendOf(settings),
		backend: settings.backend,
		credentialProblem: settings.credentialProblem,
		hasOssAccessKeySecret: settings.oss.accessKeySecret.present,
		hasSecretAccessKey: settings.r2.secretAccessKey.present,
		localDirectory: localStorageRoot(),
		ossAccessKeyId: settings.oss.accessKeyId,
		ossBucket: settings.oss.bucket,
		ossEndpoint:
			settings.oss.region === null ? null : ossEndpointOf(settings.oss.region),
		ossKeyPrefix: settings.oss.keyPrefix,
		ossPublicBaseUrl: settings.oss.publicBaseUrl,
		ossRegion: settings.oss.region,
		publicBaseUrl: settings.r2.publicBaseUrl,
		r2AccessKeyId: settings.r2.accessKeyId,
		r2Bucket: settings.r2.bucket,
		r2Endpoint: settings.r2.endpoint,
		secretStorageAvailable: isSecretStorageAvailable(),
		source: settings.source,
		updatedAt: settings.updatedAt,
		updatedByUsername: await usernameOf(settings.updatedBy),
	};
}
