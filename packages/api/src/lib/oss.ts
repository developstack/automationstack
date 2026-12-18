import { S3Client } from "@aws-sdk/client-s3";

import { type OssConnection, ossEndpointOf } from "../storage/settings-model";
import { caseImageDownloadUrl } from "./case-image-url";
import type { ObjectBackend } from "./object-storage-model";
import {
	checkR2Bucket,
	headR2Object,
	presignR2Download,
	presignR2Upload,
	putR2Object,
	readR2Object,
	removeR2Object,
} from "./r2-operations";

/**
 * 访问阿里云 OSS 的 S3 客户端（OSS 的 S3 兼容接口）。
 * - Bucket 名称放在域名中（virtual-hosted style），这是 OSS 推荐的方式。
 * - 只在接口要求时计算校验和。OSS 不支持 SDK 默认的 aws-chunked 上传；
 *   默认设置还会把空内容的 CRC32 写进签名的上传地址，浏览器上传真实文件时校验失败。
 */
export function createOssClient(connection: OssConnection): S3Client {
	return new S3Client({
		credentials: {
			accessKeyId: connection.accessKeyId,
			secretAccessKey: connection.accessKeySecret,
		},
		endpoint: ossEndpointOf(connection.region),
		forcePathStyle: false,
		region: connection.region,
		requestChecksumCalculation: "WHEN_REQUIRED",
		responseChecksumValidation: "WHEN_REQUIRED",
	});
}

/** 保存设置前检查 OSS 的连接。失败时返回原因。 */
export function checkOssBucket(
	connection: OssConnection
): Promise<string | null> {
	return checkR2Bucket(createOssClient(connection), connection.bucket, {
		fields: "地域、Bucket、AccessKey ID 和 AccessKey Secret",
		service: "阿里云 OSS",
	});
}

/** 阿里云 OSS 中的对象存储。连接参数来自存储设置页面。 */
export function createOssStorage(connection: OssConnection): ObjectBackend {
	const client = createOssClient(connection);
	const { bucket } = connection;
	const presignDownload = (storageKey: string) =>
		presignR2Download(client, bucket, storageKey);
	return {
		caseImageUrl: (storageKey) =>
			caseImageDownloadUrl(
				{ presignDownload },
				storageKey,
				connection.publicBaseUrl
			),
		headObject: (storageKey) => headR2Object(client, bucket, storageKey),
		presignDownload,
		presignUpload: (storageKey, object) =>
			presignR2Upload(client, bucket, storageKey, object),
		readObject: (storageKey) => readR2Object(client, bucket, storageKey),
		remove: (storageKey) => removeR2Object(client, bucket, storageKey),
		writeObject: (storageKey, body, contentType) =>
			putR2Object(client, bucket, storageKey, { body, contentType }),
	};
}
