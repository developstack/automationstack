import { describe, expect, it } from "vitest";

import {
	initialVaultValues,
	toVaultInput,
	type VaultEntryItem,
	validateVaultForm,
} from "@/components/vault/vault-meta";

const MASKED: VaultEntryItem = {
	description: null,
	id: "e1",
	name: "token",
	type: "masked",
	updatedAt: new Date("2026-12-01T00:00:00Z"),
	updatedByName: "alice",
	value: null,
};

describe("validateVaultForm", () => {
	const filled = {
		description: "",
		name: "a",
		type: "plain",
		value: "v",
	} as const;

	it("新建：名称和值必须填写", () => {
		expect(validateVaultForm(filled, null)).toEqual({
			description: null,
			name: null,
			value: null,
		});
		expect(
			validateVaultForm({ ...filled, name: " ", value: "" }, null)
		).toMatchObject({ name: "必须填写", value: "必须填写" });
	});

	it("隐藏的条目：值可以留空；改为明文时必须重新填写", () => {
		const values = initialVaultValues(MASKED);
		expect(values.value).toBe("");
		expect(validateVaultForm(values, MASKED).value).toBeNull();
		expect(validateVaultForm({ ...values, type: "plain" }, MASKED).value).toBe(
			"必须填写"
		);
	});

	it("名称太长", () => {
		expect(
			validateVaultForm({ ...filled, name: "a".repeat(101) }, null).name
		).toBe("最多 100 个字符");
	});
});

it("toVaultInput：去掉首尾空格，空的说明是 null", () => {
	expect(
		toVaultInput({ description: " ", name: " a ", type: "plain", value: "v" })
	).toEqual({ description: null, name: "a", type: "plain" });
});
