import { and, asc, eq, ne } from "drizzle-orm";

import { db } from "../index";
import { users } from "../schema/users";
import {
	type VaultEntry,
	type VaultEntryType,
	vaultEntries,
} from "../schema/vault-entries";

/** 列表中的一个条目。不包含隐藏条目的值，也不包含它的密文。 */
export interface VaultEntryView {
	description: string | null;
	id: string;
	name: string;
	type: VaultEntryType;
	updatedAt: Date;
	updatedByName: string | null;
	/** 明文条目的值。隐藏条目为 null。 */
	value: string | null;
}

/** 明文写在 value 中，隐藏条目的密文写在 valueCipher 中，另一个必须为 null。 */
export interface VaultValueColumns {
	type: VaultEntryType;
	value: string | null;
	valueCipher: string | null;
}

export interface VaultEntryRef {
	id: string;
	projectId: string;
}

interface VaultEntryFields extends VaultValueColumns {
	actorId: string;
	description: string | null;
	name: string;
}

export type SaveVaultEntryResult =
	| { id: string; kind: "ok" }
	| { kind: "name-taken" }
	| { kind: "not-found" };

const matches = ({ id, projectId }: VaultEntryRef) =>
	and(eq(vaultEntries.id, id), eq(vaultEntries.projectId, projectId));

export function listVaultEntries(projectId: string): Promise<VaultEntryView[]> {
	return db
		.select({
			description: vaultEntries.description,
			id: vaultEntries.id,
			name: vaultEntries.name,
			type: vaultEntries.type,
			updatedAt: vaultEntries.updatedAt,
			updatedByName: users.username,
			value: vaultEntries.value,
		})
		.from(vaultEntries)
		.leftJoin(users, eq(users.id, vaultEntries.updatedBy))
		.where(eq(vaultEntries.projectId, projectId))
		.orderBy(asc(vaultEntries.name));
}

/** 一个条目的全部列，包括密文。只在服务端使用。 */
export async function getVaultEntry(
	ref: VaultEntryRef
): Promise<VaultEntry | null> {
	const [row] = await db
		.select()
		.from(vaultEntries)
		.where(matches(ref))
		.limit(1);
	return row ?? null;
}

export async function createVaultEntry({
	actorId,
	projectId,
	...fields
}: VaultEntryFields & { projectId: string }): Promise<SaveVaultEntryResult> {
	const [row] = await db
		.insert(vaultEntries)
		.values({ ...fields, projectId, updatedBy: actorId })
		.onConflictDoNothing({
			target: [vaultEntries.projectId, vaultEntries.name],
		})
		.returning({ id: vaultEntries.id });
	return row ? { id: row.id, kind: "ok" } : { kind: "name-taken" };
}

export function updateVaultEntry({
	actorId,
	id,
	projectId,
	...fields
}: VaultEntryFields & VaultEntryRef): Promise<SaveVaultEntryResult> {
	return db.transaction(async (tx) => {
		const [sameName] = await tx
			.select({ id: vaultEntries.id })
			.from(vaultEntries)
			.where(
				and(
					eq(vaultEntries.projectId, projectId),
					eq(vaultEntries.name, fields.name),
					ne(vaultEntries.id, id)
				)
			)
			.limit(1);
		if (sameName) {
			return { kind: "name-taken" };
		}
		const [row] = await tx
			.update(vaultEntries)
			.set({ ...fields, updatedBy: actorId })
			.where(matches({ id, projectId }))
			.returning({ id: vaultEntries.id });
		return row ? { id: row.id, kind: "ok" } : { kind: "not-found" };
	});
}

/** 条目不存在时返回 false。 */
export async function removeVaultEntry(ref: VaultEntryRef): Promise<boolean> {
	const rows = await db
		.delete(vaultEntries)
		.where(matches(ref))
		.returning({ id: vaultEntries.id });
	return rows.length > 0;
}
