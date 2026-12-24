import type { StorageSettingsView } from "@automationstack/api/storage/settings-view";

import { StorageOssFields } from "@/components/storage-settings/storage-oss-fields";
import { StorageR2Fields } from "@/components/storage-settings/storage-r2-fields";
import type { StorageSettingsForm } from "@/components/storage-settings/use-storage-settings-form";

/** 选择的远程存储的配置。存储方式是服务器本地时不显示。 */
export function StorageRemoteFields({
	form,
	view,
}: {
	form: StorageSettingsForm;
	view: StorageSettingsView;
}) {
	const shared = {
		errors: form.errors,
		onChange: form.patch,
		pending: form.pending,
		values: form.values,
		view,
	};
	if (form.values.backend === "r2") {
		return (
			<StorageR2Fields
				{...shared}
				onToggleClearSecret={form.toggleClearSecretAccessKey}
			/>
		);
	}
	if (form.values.backend === "oss") {
		return (
			<StorageOssFields
				{...shared}
				onToggleClearSecret={form.toggleClearOssAccessKeySecret}
			/>
		);
	}
	return null;
}
