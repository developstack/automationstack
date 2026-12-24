import { describe, expect, it } from "vitest";

import {
	checkStorageSettingsInput,
	type SaveStorageSettingsInput,
} from "./settings-input";

const R2_INPUT: SaveStorageSettingsInput = {
	backend: "r2",
	ossAccessKeyId: null,
	ossAccessKeySecret: { kind: "keep" },
	ossBucket: null,
	ossKeyPrefix: null,
	ossPublicBaseUrl: null,
	ossRegion: null,
	publicBaseUrl: null,
	r2AccessKeyId: "access-key",
	r2Bucket: "bucket",
	r2Endpoint: "https://account.r2.cloudflarestorage.com/",
	r2SecretAccessKey: { kind: "set", value: "secret" },
};

const OSS_INPUT: SaveStorageSettingsInput = {
	...R2_INPUT,
	backend: "oss",
	ossAccessKeyId: "oss-key",
	ossAccessKeySecret: { kind: "set", value: "oss-secret" },
	ossBucket: "automationstack",
	ossPublicBaseUrl: "https://img.example.cn/",
	ossRegion: "cn-hangzhou",
};

const options = {
	hasStoredOssSecret: false,
	hasStoredSecret: false,
	production: true,
};

describe("checkStorageSettingsInput", () => {
	it("normalizes the addresses: no trailing slash", () => {
		const checked = checkStorageSettingsInput(
			{ ...R2_INPUT, publicBaseUrl: "https://img.example.com//" },
			options
		);
		expect(checked).toMatchObject({
			input: {
				publicBaseUrl: "https://img.example.com",
				r2Endpoint: "https://account.r2.cloudflarestorage.com",
			},
			kind: "ok",
		});
	});

	it.each([
		["Endpoint is missing", { r2Endpoint: null }, "Endpoint"],
		["Bucket is missing", { r2Bucket: null }, "Bucket"],
		["Access Key ID is missing", { r2AccessKeyId: null }, "Access Key ID"],
		[
			"the secret is kept but none is stored",
			{ r2SecretAccessKey: { kind: "keep" } },
			"Secret Access Key",
		],
		[
			"the secret is cleared",
			{ r2SecretAccessKey: { kind: "clear" } },
			"Secret Access Key",
		],
		[
			"the Endpoint uses http in production",
			{ r2Endpoint: "http://r2.example.com" },
			"https",
		],
		[
			"the public address has a query",
			{ publicBaseUrl: "https://img.example.com?a=1" },
			"公开基础地址",
		],
	] as const)("R2: invalid when %s", (_name, patch, mentioned) => {
		const checked = checkStorageSettingsInput(
			{ ...R2_INPUT, ...patch },
			options
		);
		expect(checked.kind).toBe("invalid");
		expect(checked.kind === "invalid" && checked.message).toContain(mentioned);
	});

	it.each([
		[
			"R2 keeps a stored secret",
			{ ...R2_INPUT, r2SecretAccessKey: { kind: "keep" } } as const,
			true,
		],
		[
			"local storage needs no R2 field",
			{
				...R2_INPUT,
				backend: "local",
				r2Bucket: null,
				r2SecretAccessKey: { kind: "keep" },
			} as const,
			false,
		],
	])("valid: %s", (_name, input, hasStoredSecret) => {
		expect(
			checkStorageSettingsInput(input, { ...options, hasStoredSecret }).kind
		).toBe("ok");
	});

	it("allows http outside production", () => {
		const checked = checkStorageSettingsInput(
			{ ...R2_INPUT, r2Endpoint: "http://127.0.0.1:9000" },
			{ ...options, production: false }
		);
		expect(checked.kind).toBe("ok");
	});

	it("OSS: normalizes the public address", () => {
		expect(checkStorageSettingsInput(OSS_INPUT, options)).toMatchObject({
			input: { ossPublicBaseUrl: "https://img.example.cn" },
			kind: "ok",
		});
	});

	it.each([
		[null, null],
		["testcases", "testcases"],
		["/team/test.cases_1/", "team/test.cases_1"],
	])("OSS: the key prefix %j is saved as %j", (ossKeyPrefix, saved) => {
		expect(
			checkStorageSettingsInput({ ...OSS_INPUT, ossKeyPrefix }, options)
		).toMatchObject({ input: { ossKeyPrefix: saved }, kind: "ok" });
	});

	it.each(["/", "..", "a/../b", "a//b", "a b", "目录", "a?b"])(
		"OSS: the key prefix %j is invalid",
		(ossKeyPrefix) => {
			expect(
				checkStorageSettingsInput({ ...OSS_INPUT, ossKeyPrefix }, options)
			).toMatchObject({
				kind: "invalid",
				message: expect.stringContaining("目录前缀"),
			});
		}
	);

	it.each([
		["the region is missing", { ossRegion: null }, "地域"],
		["the bucket is missing", { ossBucket: null }, "Bucket"],
		["the AccessKey ID is missing", { ossAccessKeyId: null }, "AccessKey ID"],
		[
			"the secret is kept but none is stored",
			{ ossAccessKeySecret: { kind: "keep" } },
			"AccessKey Secret",
		],
		[
			"the region is an endpoint",
			{ ossRegion: "oss-cn-hangzhou.aliyuncs.com" },
			"地域 ID",
		],
		["the bucket has an underscore", { ossBucket: "my_bucket" }, "小写字母"],
		[
			"the public address uses http in production",
			{ ossPublicBaseUrl: "http://img.example.cn" },
			"https",
		],
	] as const)("OSS: invalid when %s", (_name, patch, mentioned) => {
		const checked = checkStorageSettingsInput(
			{ ...OSS_INPUT, ...patch },
			options
		);
		expect(checked.kind).toBe("invalid");
		expect(checked.kind === "invalid" && checked.message).toContain(mentioned);
	});

	it.each([
		[
			"OSS keeps a stored secret",
			{ ...OSS_INPUT, ossAccessKeySecret: { kind: "keep" } } as const,
		],
		["R2 needs no OSS field", { ...R2_INPUT, ossBucket: null } as const],
	])("valid: %s", (_name, input) => {
		expect(
			checkStorageSettingsInput(input, { ...options, hasStoredOssSecret: true })
				.kind
		).toBe("ok");
	});
});
