import {
	GetObjectCommand,
	HeadBucketCommand,
	NoSuchKey,
	S3Client,
	S3ServiceException,
} from "@aws-sdk/client-s3";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { OssConnection } from "../storage/settings-model";
import { checkOssBucket, createOssStorage } from "./oss";

const ROOT: OssConnection = {
	accessKeyId: "id",
	accessKeySecret: "secret",
	bucket: "bucket",
	keyPrefix: null,
	publicBaseUrl: null,
	region: "cn-guangzhou",
};
const PREFIXED: OssConnection = { ...ROOT, keyPrefix: "team/testcases" };
const PUBLIC = { publicBaseUrl: "https://img.example.cn" };
const KEY = "test-cases/p/c/a.png";
const IMAGE = { contentLength: 1, contentType: "image/png" };

function mockSend() {
	return vi.spyOn(S3Client.prototype, "send") as unknown as ReturnType<
		typeof vi.fn
	>;
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("createOssStorage：目录前缀只加在 Bucket 中的路径上", () => {
	it.each([
		["without a prefix", ROOT, `/${KEY}`],
		["with a prefix", PREFIXED, `/team/testcases/${KEY}`],
	])(
		"%s: every address points to the same object",
		async (_name, connection, path) => {
			const storage = createOssStorage(connection);
			const signed = [
				await storage.presignUpload(KEY, IMAGE),
				await storage.presignDownload(KEY),
				await storage.caseImageUrl(KEY),
			];
			for (const address of signed) {
				const url = new URL(address);
				expect(url.host).toBe("bucket.s3.oss-cn-guangzhou.aliyuncs.com");
				expect(url.pathname).toBe(path);
			}
			await expect(
				createOssStorage({ ...connection, ...PUBLIC }).caseImageUrl(KEY)
			).resolves.toBe(`https://img.example.cn${path}`);
		}
	);

	it("server-side operations use the prefix too", async () => {
		const send = mockSend().mockResolvedValue({});
		const storage = createOssStorage(PREFIXED);
		await storage.headObject(KEY);
		await storage.readObject(KEY);
		await storage.writeObject(KEY, new Uint8Array(1), "image/png");
		await storage.remove(KEY);
		expect(send.mock.calls.map(([command]) => command.input.Key)).toEqual(
			new Array(4).fill(`team/testcases/${KEY}`)
		);
	});
});

function serviceError(name: string, httpStatusCode: number) {
	return new S3ServiceException({
		$fault: "client",
		$metadata: { httpStatusCode },
		message: name,
		name,
	});
}

describe("checkOssBucket：保存前检查连接", () => {
	it("without a prefix it checks the bucket", async () => {
		const send = mockSend().mockResolvedValue({});
		await expect(checkOssBucket(ROOT)).resolves.toBeNull();
		expect(send.mock.calls[0]?.[0]).toBeInstanceOf(HeadBucketCommand);
	});

	it("with a prefix it reads only in that directory, and a missing object is fine", async () => {
		const send = mockSend().mockRejectedValue(
			new NoSuchKey({ $metadata: { httpStatusCode: 404 }, message: "" })
		);
		await expect(checkOssBucket(PREFIXED)).resolves.toBeNull();
		expect(send).toHaveBeenCalledTimes(1);
		const command = send.mock.calls[0]?.[0];
		expect(command).toBeInstanceOf(GetObjectCommand);
		expect(command.input.Key).toBe("team/testcases/connection-check");
	});

	it.each([
		["AccessDenied", 403],
		["NoSuchBucket", 404],
	])("with a prefix, %s is a failure", async (name, status) => {
		mockSend().mockRejectedValue(serviceError(name, status));
		await expect(checkOssBucket(PREFIXED)).resolves.toContain(
			`HTTP ${status}，${name}`
		);
	});
});
