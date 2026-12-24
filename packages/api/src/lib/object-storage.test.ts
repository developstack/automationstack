import type { StorageBackendId } from "@automationstack/db/schema/storage-settings";
import { describe, expect, it, vi } from "vitest";

import type { EffectiveStorageSettings } from "../storage/settings-model";
import type { LocalObjectStorage } from "./local-storage";
import { composeObjectStorage, storagePartsOf } from "./object-storage";
import type { ObjectBackend, StoredObject } from "./object-storage-model";

vi.mock("@automationstack/env/server", () => ({ env: {} }));
vi.mock(
	"@automationstack/db/repositories/storage-settings-repository",
	() => ({})
);

function fakeBackend(name: string): ObjectBackend {
	return {
		caseImageUrl: (key) => Promise.resolve(`${name}:image:${key}`),
		headObject: () => Promise.resolve({ contentLength: 1, contentType: name }),
		presignDownload: (key) => Promise.resolve(`${name}:get:${key}`),
		presignUpload: (key) => Promise.resolve(`${name}:put:${key}`),
		readObject: (key) =>
			Promise.resolve(new TextEncoder().encode(`${name}:${key}`)),
		remove: vi.fn(() => Promise.resolve()),
		writeObject: vi.fn(() => Promise.resolve()),
	};
}

function fakeLocal(keys: string[]): LocalObjectStorage {
	return {
		...fakeBackend("local"),
		has: vi.fn((key: string) => Promise.resolve(keys.includes(key))),
	};
}

const file = (
	storageKey: string,
	storageBackend: StorageBackendId | null
): StoredObject => ({ storageBackend, storageKey });

describe("composeObjectStorage：按数据库记录的存储找文件（ADR 0012）", () => {
	const local = fakeLocal(["old-local.png"]);
	const r2 = fakeBackend("r2");
	const oss = fakeBackend("oss");
	const storage = composeObjectStorage({
		local,
		remotes: { oss, r2 },
		uploadBackend: "oss",
	});

	it.each<[string, StoredObject, string]>([
		["a file recorded on local disk", file("a.png", "local"), "local"],
		["a file recorded in R2", file("old-local.png", "r2"), "r2"],
		["a file recorded in OSS", file("b.png", "oss"), "oss"],
		[
			"an old file without a record, on local disk",
			file("old-local.png", null),
			"local",
		],
		[
			"an old file without a record, not on local disk",
			file("c.png", null),
			"r2",
		],
	])("reads and removes %s from %s", async (_name, target, holder) => {
		const { storageKey } = target;
		await expect(storage.presignDownload(target)).resolves.toBe(
			`${holder}:get:${storageKey}`
		);
		await expect(storage.caseImageUrl(target)).resolves.toBe(
			`${holder}:image:${storageKey}`
		);
		const body = await storage.readObject(target);
		expect(new TextDecoder().decode(body ?? undefined)).toBe(
			`${holder}:${storageKey}`
		);
		await storage.remove(target);
		const backends: Record<string, ObjectBackend> = { local, oss, r2 };
		expect(backends[holder]?.remove).toHaveBeenCalledWith(storageKey);
	});

	it("does not look at local disk for a file with a record", async () => {
		vi.mocked(local.has).mockClear();
		await storage.presignDownload(file("b.png", "oss"));
		expect(local.has).not.toHaveBeenCalled();
	});

	it("uses local disk when the recorded storage is no longer configured", async () => {
		const withoutRemotes = composeObjectStorage({
			local,
			remotes: {},
			uploadBackend: "local",
		});
		await expect(
			withoutRemotes.presignDownload(file("b.png", "oss"))
		).resolves.toBe("local:get:b.png");
		await expect(
			withoutRemotes.presignDownload(file("c.png", null))
		).resolves.toBe("local:get:c.png");
	});

	it("sends new files to the upload backend and names it", async () => {
		expect(storage.uploadBackend).toBe("oss");
		await expect(
			storage.uploads.presignUpload("new.png", {
				contentLength: 1,
				contentType: "image/png",
			})
		).resolves.toBe("oss:put:new.png");
	});

	it("refuses an upload backend that is not configured", () => {
		expect(() =>
			composeObjectStorage({ local, remotes: {}, uploadBackend: "oss" })
		).toThrow("no oss storage");
	});
});

const COMPLETE_R2 = {
	accessKeyId: "id",
	bucket: "bucket",
	endpoint: "https://account.r2.example.test",
	publicBaseUrl: null,
	secretAccessKey: { present: true, value: "secret" },
};

const COMPLETE_OSS: EffectiveStorageSettings["oss"] = {
	accessKeyId: "oss-id",
	accessKeySecret: { present: true, value: "oss-secret" },
	bucket: "automationstack",
	keyPrefix: null,
	publicBaseUrl: null,
	region: "cn-hangzhou",
};

function settings(
	backend: StorageBackendId,
	r2: EffectiveStorageSettings["r2"],
	oss: EffectiveStorageSettings["oss"] = { ...COMPLETE_OSS, bucket: null }
): EffectiveStorageSettings {
	return {
		backend,
		credentialProblem: null,
		oss,
		r2,
		source: "database",
		updatedAt: null,
		updatedBy: null,
	};
}

describe("storagePartsOf", () => {
	const local = fakeLocal([]);

	it.each([
		[
			"local, no R2",
			settings("local", { ...COMPLETE_R2, bucket: null }),
			"local",
			false,
		],
		[
			"local, R2 kept for old files",
			settings("local", COMPLETE_R2),
			"local",
			true,
		],
		["r2, complete", settings("r2", COMPLETE_R2), "r2", true],
		[
			"r2, secret cannot be decrypted",
			settings("r2", {
				...COMPLETE_R2,
				secretAccessKey: { present: true, value: null },
			}),
			"local",
			false,
		],
	])("%s: uploads go to %s", (_name, value, upload, hasR2) => {
		const parts = storagePartsOf(value, local);
		expect(parts.uploadBackend).toBe(upload);
		expect(parts.remotes.r2 !== undefined).toBe(hasR2);
	});

	it.each([
		["oss, complete, R2 kept for old files", COMPLETE_OSS, "oss", true],
		[
			"oss, secret cannot be decrypted",
			{ ...COMPLETE_OSS, accessKeySecret: { present: true, value: null } },
			"local",
			false,
		],
	])("%s: uploads go to %s", (_name, oss, upload, hasOss) => {
		const parts = storagePartsOf(settings("oss", COMPLETE_R2, oss), local);
		expect(parts.uploadBackend).toBe(upload);
		expect(parts.remotes.oss !== undefined).toBe(hasOss);
		expect(parts.remotes.r2).toBeDefined();
	});
});
