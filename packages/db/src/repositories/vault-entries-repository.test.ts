import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import {
	createVaultEntry,
	getVaultEntry,
	listVaultEntries,
	removeVaultEntry,
	updateVaultEntry,
} from "./vault-entries-repository";

// 仓库使用 ../index 的连接池。测试中换成内存数据库（PGlite），执行仓库中的全部迁移。
const memory = vi.hoisted(() => ({ client: null as PGlite | null }));

vi.mock("../index", async () => {
	const { PGlite: MemoryPostgres } = await import("@electric-sql/pglite");
	const { drizzle } = await import("drizzle-orm/pglite");
	const schema = await import("../schema");
	const client = new MemoryPostgres();
	memory.client = client;
	return { db: drizzle({ client, schema }) };
});

const ALICE = "62000000-0000-4000-8000-000000000001";
const PROJECTS = [2, 3, 4, 5].map(
	(n) => `62000000-0000-4000-8000-00000000000${n}`
) as [string, string, string, string];
const PLAIN = { type: "plain", value: "https://a", valueCipher: null } as const;
const MASKED = { type: "masked", value: null, valueCipher: "box" } as const;

function memoryDb(): PGlite {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client;
}

async function create(
	projectId: string,
	name: string,
	columns: typeof PLAIN | typeof MASKED = PLAIN
) {
	const result = await createVaultEntry({
		actorId: ALICE,
		description: null,
		name,
		projectId,
		...columns,
	});
	if (result.kind !== "ok") {
		throw new Error(result.kind);
	}
	return result.id;
}

beforeAll(async () => {
	await migrateAll(memoryDb());
	await memoryDb().query(
		"INSERT INTO users (id, username) VALUES ($1, 'alice')",
		[ALICE]
	);
	await memoryDb().query(
		"INSERT INTO projects (id, name) SELECT id, 'p' FROM unnest($1::uuid[]) AS id",
		[PROJECTS]
	);
}, 60_000);

afterAll(async () => {
	await memoryDb().close();
});

describe("Vault 条目", () => {
	const [listed, named, updated, other] = PROJECTS;

	it("列表按名称排序，只有本项目的条目，不包含隐藏条目的值和密文", async () => {
		await create(listed, "b", MASKED);
		await create(listed, "a");
		await create(other, "c");
		const entries = await listVaultEntries(listed);
		expect(entries).toMatchObject([
			{ name: "a", type: "plain", updatedByName: "alice", value: "https://a" },
			{ name: "b", type: "masked", value: null },
		]);
		expect(JSON.stringify(entries)).not.toContain("box");
	});

	it("同一个项目中名称不能重复，不同项目可以", async () => {
		await create(named, "same");
		const second = await create(named, "second");
		await expect(create(named, "same")).rejects.toThrow("name-taken");
		await expect(create(other, "same")).resolves.toBeTruthy();
		const rename = {
			actorId: ALICE,
			description: null,
			name: "same",
			...PLAIN,
		};
		await expect(
			updateVaultEntry({ ...rename, id: second, projectId: named })
		).resolves.toEqual({ kind: "name-taken" });
	});

	it("可以修改类型和值，名称不变时不算重复", async () => {
		const id = await create(updated, "token");
		await updateVaultEntry({
			actorId: ALICE,
			description: "说明",
			id,
			name: "token",
			projectId: updated,
			...MASKED,
		});
		await expect(
			getVaultEntry({ id, projectId: updated })
		).resolves.toMatchObject({ description: "说明", ...MASKED });
	});

	it("不能用别的项目的 id 读取、修改或删除条目", async () => {
		const id = await create(updated, "guarded");
		const ref = { id, projectId: other };
		await expect(getVaultEntry(ref)).resolves.toBeNull();
		await expect(
			updateVaultEntry({
				...ref,
				actorId: ALICE,
				description: null,
				name: "x",
				...PLAIN,
			})
		).resolves.toEqual({ kind: "not-found" });
		await expect(removeVaultEntry(ref)).resolves.toBe(false);
		await expect(removeVaultEntry({ id, projectId: updated })).resolves.toBe(
			true
		);
	});

	it("数据库拒绝把隐藏条目的值写成明文", async () => {
		await expect(
			memoryDb().query(
				"INSERT INTO vault_entries (project_id, name, type, value) VALUES ($1, 'bad', 'masked', 'secret')",
				[other]
			)
		).rejects.toThrow("vault_entries_value_matches_type");
	});
});
