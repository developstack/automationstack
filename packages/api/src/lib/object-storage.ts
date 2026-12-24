import type { StorageBackendId } from "@automationstack/db/schema/storage-settings";

import type { EffectiveStorageSettings } from "../storage/settings-model";
import {
	activeBackendOf,
	ossConnectionOf,
	r2ConnectionOf,
} from "../storage/settings-model";
import { getEffectiveStorageSettings } from "../storage/settings-store";
import { createLocalStorage, type LocalObjectStorage } from "./local-storage";
import type {
	ObjectBackend,
	ObjectStorage,
	StoredObject,
} from "./object-storage-model";
import { createOssStorage } from "./oss";
import { createR2Storage } from "./r2";

export type {
	ObjectBackend,
	ObjectStorage,
	StoredObject,
	UploadObject,
	UploadTarget,
} from "./object-storage-model";

/** 服务器本地目录以外的存储。 */
export type RemoteBackendId = Exclude<StorageBackendId, "local">;

export interface StorageParts {
	local: LocalObjectStorage;
	/** 配置完整的远程存储。存储方式改为别的以后，它们仍然用于读取以前上传的文件。 */
	remotes: Partial<Record<RemoteBackendId, ObjectBackend>>;
	/** 新上传的文件写到这个存储。它是 local，或 remotes 中的一个。 */
	uploadBackend: StorageBackendId;
}

/**
 * 把各个存储合成一个存储（ADR 0012）。新文件写到 uploadBackend。
 * 读取和删除已登记的文件时，使用数据库中记录的存储。这个存储的配置已经删除时，使用本地目录，
 * 所以页面仍然可以打开，只是这个文件不能显示。
 * 没有记录存储的文件（ADR 0012 之前上传）：本地目录中有这个对象就用本地，否则用 R2。
 */
export function composeObjectStorage(parts: StorageParts): ObjectStorage {
	const { local, remotes } = parts;
	const backendOf = (id: StorageBackendId): ObjectBackend | null =>
		id === "local" ? local : (remotes[id] ?? null);
	const uploads = backendOf(parts.uploadBackend);
	if (uploads === null) {
		throw new Error(
			`composeObjectStorage: no ${parts.uploadBackend} storage for uploads`
		);
	}
	const holder = async (file: StoredObject): Promise<ObjectBackend> => {
		if (file.storageBackend !== null) {
			return backendOf(file.storageBackend) ?? local;
		}
		const { r2 } = remotes;
		if (r2 === undefined || (await local.has(file.storageKey))) {
			return local;
		}
		return r2;
	};
	return {
		caseImageUrl: async (file) =>
			(await holder(file)).caseImageUrl(file.storageKey),
		presignDownload: async (file) =>
			(await holder(file)).presignDownload(file.storageKey),
		readObject: async (file) =>
			(await holder(file)).readObject(file.storageKey),
		remove: async (file) => (await holder(file)).remove(file.storageKey),
		uploadBackend: parts.uploadBackend,
		uploads,
	};
}

/**
 * 由存储设置得出各部分。选择的存储的配置不完整（例如密钥不能解密）时，
 * 新文件写到本地，上传功能仍然可用。存储设置页面显示这个问题。
 */
export function storagePartsOf(
	settings: EffectiveStorageSettings,
	local: LocalObjectStorage = createLocalStorage()
): StorageParts {
	const remotes: StorageParts["remotes"] = {};
	const r2Connection = r2ConnectionOf(settings.r2);
	if (r2Connection !== null) {
		remotes.r2 = createR2Storage(r2Connection);
	}
	const ossConnection = ossConnectionOf(settings.oss);
	if (ossConnection !== null) {
		remotes.oss = createOssStorage(ossConnection);
	}
	return { local, remotes, uploadBackend: activeBackendOf(settings) };
}

let cached: {
	settings: EffectiveStorageSettings;
	storage: ObjectStorage;
} | null = null;

/** 当前的对象存储。存储设置变化后，下一次调用使用新的设置。 */
export async function getObjectStorage(): Promise<ObjectStorage> {
	const settings = await getEffectiveStorageSettings();
	if (cached?.settings !== settings) {
		cached = {
			settings,
			storage: composeObjectStorage(storagePartsOf(settings)),
		};
	}
	return cached.storage;
}
