import { saveStorageSettings } from "@automationstack/db/repositories/storage-settings-repository";
import type { ChangedSettingsField } from "@automationstack/db/schema/settings-change-log";

import type { SettingsActor } from "../settings/actor";
import type { SecretUpdate } from "../settings/input";
import { type StoredSecret, secretColumnFor } from "../settings/secrets";
import type { SaveStorageSettingsInput } from "./settings-input";
import type {
	EffectiveStorageSettings,
	OssConnection,
	R2Connection,
} from "./settings-model";
import {
	getEffectiveStorageSettings,
	invalidateStorageSettingsCache,
} from "./settings-store";

export type SaveStorageSettingsOutcome =
	| { kind: "connection-failed"; message: string }
	| { kind: "master-key-missing" }
	| { kind: "ok" };

/** 保存前检查选择的远程存储的连接。失败时返回原因。 */
export interface StorageConnectionChecks {
	oss: (connection: OssConnection) => Promise<string | null>;
	r2: (connection: R2Connection) => Promise<string | null>;
}

function plainFields(settings: EffectiveStorageSettings) {
	return {
		backend: settings.backend,
		ossAccessKeyId: settings.oss.accessKeyId,
		ossBucket: settings.oss.bucket,
		ossKeyPrefix: settings.oss.keyPrefix,
		ossPublicBaseUrl: settings.oss.publicBaseUrl,
		ossRegion: settings.oss.region,
		publicBaseUrl: settings.r2.publicBaseUrl,
		r2AccessKeyId: settings.r2.accessKeyId,
		r2Bucket: settings.r2.bucket,
		r2Endpoint: settings.r2.endpoint,
	};
}

function secretChange(
	field: string,
	update: SecretUpdate,
	current: StoredSecret
): ChangedSettingsField[] {
	if (update.kind === "set") {
		return [{ change: "changed", field }];
	}
	if (update.kind === "clear" && current.present) {
		return [{ change: "cleared", field }];
	}
	return [];
}

/** 修改记录中的字段列表。只记录字段名和「已修改 / 已清空」，不记录任何值。 */
export function diffStorageSettings(
	current: EffectiveStorageSettings,
	next: SaveStorageSettingsInput
): ChangedSettingsField[] {
	const before = plainFields(current);
	const changes: ChangedSettingsField[] = [];
	for (const field of Object.keys(before) as (keyof typeof before)[]) {
		if (before[field] !== next[field]) {
			changes.push({
				change: next[field] === null ? "cleared" : "changed",
				field,
			});
		}
	}
	return [
		...changes,
		...secretChange(
			"r2SecretAccessKey",
			next.r2SecretAccessKey,
			current.r2.secretAccessKey
		),
		...secretChange(
			"ossAccessKeySecret",
			next.ossAccessKeySecret,
			current.oss.accessKeySecret
		),
	];
}

/** 保存后的密钥明文：新填写的值，或保留的已保存的值。 */
function secretValueOf(
	update: SecretUpdate,
	current: StoredSecret
): string | null {
	if (update.kind === "set") {
		return update.value;
	}
	return update.kind === "keep" ? current.value : null;
}

function r2ConnectionOfInput(
	input: SaveStorageSettingsInput,
	current: EffectiveStorageSettings
): R2Connection | null {
	const secretAccessKey = secretValueOf(
		input.r2SecretAccessKey,
		current.r2.secretAccessKey
	);
	if (
		!(input.r2AccessKeyId && input.r2Bucket && input.r2Endpoint) ||
		secretAccessKey === null
	) {
		return null;
	}
	return {
		accessKeyId: input.r2AccessKeyId,
		bucket: input.r2Bucket,
		endpoint: input.r2Endpoint,
		publicBaseUrl: input.publicBaseUrl,
		secretAccessKey,
	};
}

function ossConnectionOfInput(
	input: SaveStorageSettingsInput,
	current: EffectiveStorageSettings
): OssConnection | null {
	const accessKeySecret = secretValueOf(
		input.ossAccessKeySecret,
		current.oss.accessKeySecret
	);
	if (
		!(input.ossAccessKeyId && input.ossBucket && input.ossRegion) ||
		accessKeySecret === null
	) {
		return null;
	}
	return {
		accessKeyId: input.ossAccessKeyId,
		accessKeySecret,
		bucket: input.ossBucket,
		keyPrefix: input.ossKeyPrefix,
		publicBaseUrl: input.ossPublicBaseUrl,
		region: input.ossRegion,
	};
}

/** 检查选择的远程存储能否连接。存储方式是本地时不检查。 */
async function connectionProblem(
	input: SaveStorageSettingsInput,
	current: EffectiveStorageSettings,
	checks: StorageConnectionChecks
): Promise<string | null> {
	if (input.backend === "r2") {
		const connection = r2ConnectionOfInput(input, current);
		return connection === null
			? "已保存的 Secret Access Key 不能解密。重新填写它"
			: await checks.r2(connection);
	}
	if (input.backend === "oss") {
		const connection = ossConnectionOfInput(input, current);
		return connection === null
			? "已保存的 AccessKey Secret 不能解密。重新填写它"
			: await checks.oss(connection);
	}
	return null;
}

/**
 * 保存存储设置：选择的远程存储先检查连接，再加密密钥，写入 storage_settings
 * 和一条修改记录，然后让缓存失效。输入必须已经通过 checkStorageSettingsInput。
 */
export async function saveEffectiveStorageSettings(
	input: SaveStorageSettingsInput,
	actor: SettingsActor,
	checks: StorageConnectionChecks
): Promise<SaveStorageSettingsOutcome> {
	// 先让缓存失效，保证修改记录与数据库中的当前值比较。
	invalidateStorageSettingsCache();
	const current = await getEffectiveStorageSettings();
	const problem = await connectionProblem(input, current, checks);
	if (problem !== null) {
		return { kind: "connection-failed", message: problem };
	}
	const r2Secret = await secretColumnFor(
		input.r2SecretAccessKey,
		current,
		current.r2.secretAccessKey
	);
	const ossSecret = await secretColumnFor(
		input.ossAccessKeySecret,
		current,
		current.oss.accessKeySecret
	);
	if (r2Secret.kind !== "ok" || ossSecret.kind !== "ok") {
		return { kind: "master-key-missing" };
	}
	await saveStorageSettings({
		actorId: actor.id,
		changedFields: diffStorageSettings(current, input),
		values: {
			backend: input.backend,
			ossAccessKeyId: input.ossAccessKeyId,
			ossAccessKeySecretCipher: ossSecret.cipher,
			ossBucket: input.ossBucket,
			ossKeyPrefix: input.ossKeyPrefix,
			ossPublicBaseUrl: input.ossPublicBaseUrl,
			ossRegion: input.ossRegion,
			publicBaseUrl: input.publicBaseUrl,
			r2AccessKeyId: input.r2AccessKeyId,
			r2Bucket: input.r2Bucket,
			r2Endpoint: input.r2Endpoint,
			r2SecretAccessKeyCipher: r2Secret.cipher,
		},
	});
	invalidateStorageSettingsCache();
	return { kind: "ok" };
}
