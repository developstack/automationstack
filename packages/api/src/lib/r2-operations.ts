import {
	DeleteObjectCommand,
	GetObjectCommand,
	HeadBucketCommand,
	HeadObjectCommand,
	NoSuchKey,
	NotFound,
	PutObjectCommand,
	S3Client,
	S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import type { AttachmentObjectHead } from "./attachment-ingest";
import {
	DOWNLOAD_URL_TTL_SECONDS,
	UPLOAD_URL_TTL_SECONDS,
} from "./attachment-policy";
import type { UploadObject } from "./object-storage-model";

const NOT_FOUND_STATUS = 404;

function isObjectMissing(error: unknown): boolean {
	if (error instanceof NotFound) {
		return true;
	}
	if (error instanceof S3ServiceException) {
		return error.$metadata.httpStatusCode === NOT_FOUND_STATUS;
	}
	return false;
}

export interface R2Credentials {
	accessKeyId: string;
	endpoint: string;
	secretAccessKey: string;
}

export function createR2Client(credentials: R2Credentials): S3Client {
	return new S3Client({
		credentials: {
			accessKeyId: credentials.accessKeyId,
			secretAccessKey: credentials.secretAccessKey,
		},
		endpoint: credentials.endpoint,
		forcePathStyle: true,
		region: "auto",
	});
}

export async function headR2Object(
	client: S3Client,
	bucket: string,
	storageKey: string
): Promise<AttachmentObjectHead | null> {
	try {
		const head = await client.send(
			new HeadObjectCommand({ Bucket: bucket, Key: storageKey })
		);
		return {
			contentLength: head.ContentLength ?? 0,
			contentType: head.ContentType ?? "application/octet-stream",
		};
	} catch (error) {
		if (isObjectMissing(error)) {
			return null;
		}
		throw error;
	}
}

export function presignR2Download(
	client: S3Client,
	bucket: string,
	storageKey: string
): Promise<string> {
	return getSignedUrl(
		client,
		new GetObjectCommand({ Bucket: bucket, Key: storageKey }),
		{ expiresIn: DOWNLOAD_URL_TTL_SECONDS }
	);
}

/**
 * 签发 PUT 上传地址。签名包含 content-type 和 content-length：类型或大小与声明不同的请求，
 * R2 拒绝（403 SignatureDoesNotMatch）。所以在地址有效期内，不能用另一个大小的文件替换已经上传的文件。
 */
export function presignR2Upload(
	client: S3Client,
	bucket: string,
	storageKey: string,
	object: UploadObject
): Promise<string> {
	return getSignedUrl(
		client,
		new PutObjectCommand({
			Bucket: bucket,
			ContentLength: object.contentLength,
			ContentType: object.contentType,
			Key: storageKey,
		}),
		{
			expiresIn: UPLOAD_URL_TTL_SECONDS,
			signableHeaders: new Set(["content-length", "content-type"]),
		}
	);
}

export async function readR2Object(
	client: S3Client,
	bucket: string,
	storageKey: string
): Promise<Uint8Array | null> {
	try {
		const object = await client.send(
			new GetObjectCommand({ Bucket: bucket, Key: storageKey })
		);
		return (await object.Body?.transformToByteArray()) ?? null;
	} catch (error) {
		if (isObjectMissing(error)) {
			return null;
		}
		throw error;
	}
}

export async function putR2Object(
	client: S3Client,
	bucket: string,
	storageKey: string,
	object: { body: Uint8Array; contentType: string }
): Promise<void> {
	await client.send(
		new PutObjectCommand({
			Body: object.body,
			Bucket: bucket,
			ContentLength: object.body.byteLength,
			ContentType: object.contentType,
			Key: storageKey,
		})
	);
}

export async function removeR2Object(
	client: S3Client,
	bucket: string,
	storageKey: string
): Promise<void> {
	await client.send(
		new DeleteObjectCommand({ Bucket: bucket, Key: storageKey })
	);
}

const CONNECTION_CHECK_TIMEOUT_MS = 10_000;

/** 连接检查失败时，错误信息中的服务名和要检查的字段。 */
export interface BucketCheckNames {
	fields: string;
	service: string;
}

const R2_CHECK_NAMES: BucketCheckNames = {
	fields: "Bucket、Access Key ID 和 Secret Access Key",
	service: "R2",
};

async function connectionProblemOf(
	request: (abortSignal: AbortSignal) => Promise<unknown>,
	names: BucketCheckNames
): Promise<string | null> {
	try {
		await request(AbortSignal.timeout(CONNECTION_CHECK_TIMEOUT_MS));
		return null;
	} catch (error) {
		if (error instanceof S3ServiceException) {
			const status = error.$metadata.httpStatusCode;
			return `${names.service} 拒绝了请求（HTTP ${status ?? "未知"}，${error.name}）。检查 ${names.fields}`;
		}
		const reason = error instanceof Error ? error.message : String(error);
		return `不能连接 Endpoint：${reason}`;
	}
}

/** 检查能否访问 bucket。可以访问时返回 null，否则返回原因。只读，不写入任何对象。 */
export function checkR2Bucket(
	client: S3Client,
	bucket: string,
	names: BucketCheckNames = R2_CHECK_NAMES
): Promise<string | null> {
	return connectionProblemOf(
		(abortSignal) =>
			client.send(new HeadBucketCommand({ Bucket: bucket }), { abortSignal }),
		names
	);
}

/**
 * 检查能否读取一个目录中的对象。密钥可能只有这个目录的权限，不能访问整个 bucket。
 * 对象不存在（NoSuchKey）也表示可以访问。使用 GET，因为 HEAD 的 404 不能区分对象不存在和 bucket 不存在。
 */
export function checkObjectAccess(
	client: S3Client,
	bucket: string,
	storageKey: string,
	names: BucketCheckNames
): Promise<string | null> {
	return connectionProblemOf(async (abortSignal) => {
		try {
			await client.send(
				new GetObjectCommand({ Bucket: bucket, Key: storageKey }),
				{ abortSignal }
			);
		} catch (error) {
			if (!(error instanceof NoSuchKey)) {
				throw error;
			}
		}
	}, names);
}
