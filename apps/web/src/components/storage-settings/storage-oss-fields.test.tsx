import type { StorageSettingsView } from "@automationstack/api/storage/settings-view";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { StorageOssFields } from "@/components/storage-settings/storage-oss-fields";
import {
	initialStorageSettingsValues,
	NO_STORAGE_SETTINGS_ERRORS,
} from "@/components/storage-settings/storage-settings-form-values";

const ENDPOINT_LINE = /保存后使用的 Endpoint/;
const NEW_SECRET_HINT = /RAM 用户创建 AccessKey/;

const VIEW: StorageSettingsView = {
	activeBackend: "oss",
	backend: "oss",
	credentialProblem: null,
	hasOssAccessKeySecret: true,
	hasSecretAccessKey: false,
	localDirectory: "/var/lib/automationstack/files",
	ossAccessKeyId: "oss-key",
	ossBucket: "automationstack",
	ossEndpoint: "https://s3.oss-cn-hangzhou.aliyuncs.com",
	ossKeyPrefix: "testcases",
	ossPublicBaseUrl: null,
	ossRegion: "cn-hangzhou",
	publicBaseUrl: null,
	r2AccessKeyId: null,
	r2Bucket: null,
	r2Endpoint: null,
	secretStorageAvailable: true,
	source: "database",
	updatedAt: null,
	updatedByUsername: null,
};

function renderFields(view: StorageSettingsView) {
	const onChange = vi.fn();
	render(
		<StorageOssFields
			errors={NO_STORAGE_SETTINGS_ERRORS}
			onChange={onChange}
			onToggleClearSecret={vi.fn()}
			pending={false}
			values={initialStorageSettingsValues(view)}
			view={view}
		/>
	);
	return onChange;
}

describe("StorageOssFields：阿里云 OSS 的配置", () => {
	it("shows the saved values, the endpoint from the region, and that a secret is stored", () => {
		renderFields(VIEW);
		expect((screen.getByLabelText("地域 ID") as HTMLInputElement).value).toBe(
			"cn-hangzhou"
		);
		expect(
			screen.getByText("https://s3.oss-cn-hangzhou.aliyuncs.com")
		).toBeDefined();
		expect(screen.getByText("已保存。留空表示不修改。")).toBeDefined();
		expect(
			(screen.getByLabelText("目录前缀（可选）") as HTMLInputElement).value
		).toBe("testcases");
	});

	it("without a region there is no endpoint line, and a new secret is asked for", () => {
		renderFields({
			...VIEW,
			hasOssAccessKeySecret: false,
			ossEndpoint: null,
			ossRegion: null,
		});
		expect(screen.queryByText(ENDPOINT_LINE)).toBeNull();
		expect(screen.getByText(NEW_SECRET_HINT)).toBeDefined();
	});

	it("reports a typed value with its field name", () => {
		const onChange = renderFields(VIEW);
		fireEvent.change(screen.getByLabelText("Bucket"), {
			target: { value: "images" },
		});
		expect(onChange).toHaveBeenCalledWith({ ossBucket: "images" });
	});
});
