import type { AppRouterClient } from "@automationstack/api/routers/index";
import {
	VAULT_DESCRIPTION_MAX_LENGTH,
	VAULT_NAME_MAX_LENGTH,
	VAULT_VALUE_MAX_LENGTH,
} from "@automationstack/api/schemas/vault";

export type VaultEntryItem = Awaited<
	ReturnType<AppRouterClient["vault"]["list"]>
>[number];

export type VaultEntryType = VaultEntryItem["type"];

export const VAULT_TYPE_LABELS: Record<VaultEntryType, string> = {
	masked: "隐藏",
	plain: "明文",
};

export const VAULT_TYPE_HINTS: Record<VaultEntryType, string> = {
	masked: "值加密保存。每次查看都要输入自己的登录密码。",
	plain: "项目成员直接看到值。不要用它保存密码。",
};

export interface VaultFormValues {
	description: string;
	name: string;
	type: VaultEntryType;
	value: string;
}

export interface VaultFormErrors {
	description: string | null;
	name: string | null;
	value: string | null;
}

export function initialVaultValues(
	entry: VaultEntryItem | null
): VaultFormValues {
	return {
		description: entry?.description ?? "",
		name: entry?.name ?? "",
		type: entry?.type ?? "plain",
		value: entry?.value ?? "",
	};
}

/** 原来就是隐藏的条目，值留空表示不修改。 */
export function canKeepValue(
	entry: VaultEntryItem | null,
	type: VaultEntryType
): boolean {
	return entry?.type === "masked" && type === "masked";
}

function tooLong(value: string, max: number): string | null {
	return value.length > max ? `最多 ${max} 个字符` : null;
}

export function validateVaultForm(
	values: VaultFormValues,
	entry: VaultEntryItem | null
): VaultFormErrors {
	const name = values.name.trim();
	const valueMissing = values.value === "" && !canKeepValue(entry, values.type);
	return {
		description: tooLong(
			values.description.trim(),
			VAULT_DESCRIPTION_MAX_LENGTH
		),
		name: name === "" ? "必须填写" : tooLong(name, VAULT_NAME_MAX_LENGTH),
		value: valueMissing
			? "必须填写"
			: tooLong(values.value, VAULT_VALUE_MAX_LENGTH),
	};
}

export function toVaultInput(values: VaultFormValues) {
	const description = values.description.trim();
	return {
		description: description === "" ? null : description,
		name: values.name.trim(),
		type: values.type,
	};
}
