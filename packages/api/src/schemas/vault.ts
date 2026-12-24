import { z } from "zod";

export const VAULT_NAME_MAX_LENGTH = 100;
export const VAULT_VALUE_MAX_LENGTH = 10_000;
export const VAULT_DESCRIPTION_MAX_LENGTH = 500;

const vaultFields = {
	description: z.string().trim().max(VAULT_DESCRIPTION_MAX_LENGTH).nullable(),
	name: z.string().trim().min(1).max(VAULT_NAME_MAX_LENGTH),
	projectId: z.uuid(),
	type: z.enum(["plain", "masked"]),
};

const valueSchema = z.string().min(1).max(VAULT_VALUE_MAX_LENGTH);

export const createVaultEntrySchema = z.object({
	...vaultFields,
	value: valueSchema,
});

/** 没有 value 表示保留原来的值。 */
export const updateVaultEntrySchema = z.object({
	...vaultFields,
	id: z.uuid(),
	value: valueSchema.optional(),
});

export const vaultEntryRefSchema = z.object({
	id: z.uuid(),
	projectId: z.uuid(),
});
