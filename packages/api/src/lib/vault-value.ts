import type { VaultValueColumns } from "@automationstack/db/repositories/vault-entries-repository";
import type {
	VaultEntry,
	VaultEntryType,
} from "@automationstack/db/schema/vault-entries";

import { encryptWithMasterKey } from "../settings/secrets";

export type VaultValueResult =
	| { columns: VaultValueColumns; kind: "ok" }
	| { kind: "master-key-missing" }
	| { kind: "value-required" };

/** 把值换成数据库的列：明文直接保存，隐藏的值加密后保存。 */
export async function sealVaultValue(
	type: VaultEntryType,
	value: string
): Promise<VaultValueResult> {
	if (type === "plain") {
		return { columns: { type, value, valueCipher: null }, kind: "ok" };
	}
	const valueCipher = await encryptWithMasterKey(value);
	return valueCipher === null
		? { kind: "master-key-missing" }
		: { columns: { type, value: null, valueCipher }, kind: "ok" };
}

/**
 * 修改条目后的列。没有新的值时保留原来的值；明文改为隐藏时，加密原来的值。
 * 隐藏改为明文时必须填写新的值：否则不输入密码就能看到原来的值。
 */
export function nextVaultValue(
	current: Pick<VaultEntry, "type" | "value" | "valueCipher">,
	type: VaultEntryType,
	value: string | undefined
): Promise<VaultValueResult> | VaultValueResult {
	if (value !== undefined) {
		return sealVaultValue(type, value);
	}
	if (current.type === type) {
		const { value: plain, valueCipher } = current;
		return { columns: { type, value: plain, valueCipher }, kind: "ok" };
	}
	return current.value === null
		? { kind: "value-required" }
		: sealVaultValue(type, current.value);
}
