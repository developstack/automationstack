import type { StorageBackendId } from "@automationstack/db/schema/storage-settings";

import type { AttachmentObjectStore } from "./attachment-ingest";

/** 上传地址允许的对象：类型和准确的字节数。 */
export interface UploadObject {
	contentLength: number;
	contentType: string;
}

/** 一个存储：服务器本地目录、Cloudflare R2 或阿里云 OSS。 */
export interface ObjectBackend extends AttachmentObjectStore {
	/** 用例图片的下载地址。地址长期不变，所以浏览器可以缓存它。 */
	caseImageUrl: (storageKey: string) => Promise<string>;
	/** 有过期时间的下载地址。执行页的附件使用它。 */
	presignDownload: (storageKey: string) => Promise<string>;
	/** 签发上传地址。地址只接受这个类型和这个准确大小的文件。 */
	presignUpload: (storageKey: string, object: UploadObject) => Promise<string>;
	/** 读取对象的内容。对象不存在时返回 null。 */
	readObject: (storageKey: string) => Promise<Uint8Array | null>;
	/** 写入对象。服务端复制文件时使用，例如把实际附件复制为预期截图。 */
	writeObject: (
		storageKey: string,
		body: Uint8Array,
		contentType: string
	) => Promise<void>;
}

/**
 * 数据库中记录的一个文件：路径和所在的存储（ADR 0012）。
 * storageBackend 为 null 表示记录存储方式之前上传的文件。
 */
export interface StoredObject {
	storageBackend: StorageBackendId | null;
	storageKey: string;
}

/**
 * 所有存储合在一起。新文件写到 uploads，数据库记录 uploadBackend。
 * 读取和删除已登记的文件时，按记录的存储找到文件。
 */
export interface ObjectStorage {
	caseImageUrl: (file: StoredObject) => Promise<string>;
	presignDownload: (file: StoredObject) => Promise<string>;
	readObject: (file: StoredObject) => Promise<Uint8Array | null>;
	remove: (file: StoredObject) => Promise<void>;
	/** 新上传的文件写到哪一个存储。登记文件时把它写入数据库。 */
	uploadBackend: StorageBackendId;
	/** 新上传的文件写到这个存储。签发上传地址、检查刚上传的文件、复制文件时使用。 */
	uploads: ObjectBackend;
}

/** 登记刚上传的文件时需要的部分：检查文件，并记录文件所在的存储。 */
export interface UploadTarget {
	uploadBackend: StorageBackendId;
	uploads: AttachmentObjectStore;
}
