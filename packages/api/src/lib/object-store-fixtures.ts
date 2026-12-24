import type { StorageBackendId } from "@automationstack/db/schema/storage-settings";

import type {
	AttachmentObjectHead,
	AttachmentObjectStore,
} from "./attachment-ingest";
import type { UploadTarget } from "./object-storage-model";

export const VALID_HEAD: AttachmentObjectHead = {
	contentLength: 1024,
	contentType: "image/png",
};

export interface FakeStore extends AttachmentObjectStore {
	calls: string[];
}

/** 记录每次调用的假对象存储。HeadObject 总是返回 head。 */
export function createStore(
	head: AttachmentObjectHead | null = VALID_HEAD
): FakeStore {
	const calls: string[] = [];
	return {
		calls,
		headObject: (storageKey) => {
			calls.push(`headObject:${storageKey}`);
			return Promise.resolve(head);
		},
		remove: (storageKey) => {
			calls.push(`remove:${storageKey}`);
			return Promise.resolve();
		},
	};
}

/** 新文件写到 store 的上传目标。登记的文件记录 backend。 */
export function uploadTargetOf(
	store: AttachmentObjectStore,
	backend: StorageBackendId = "local"
): UploadTarget {
	return { uploadBackend: backend, uploads: store };
}
