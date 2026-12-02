import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import { listProjectCaseTags } from "./case-tags-repository";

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

const PROJECT = "70000000-0000-4000-8000-000000000001";
const OTHER_PROJECT = "70000000-0000-4000-8000-000000000002";
// 支付 > 退款 > 部分退款
const PAYMENT = "70000000-0000-4000-8000-000000000011";
const REFUND = "70000000-0000-4000-8000-000000000012";
const PARTIAL = "70000000-0000-4000-8000-000000000013";
const OTHER_MODULE = "70000000-0000-4000-8000-000000000014";

function memoryDb(): PGlite {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client;
}

beforeAll(async () => {
	await migrateAll(memoryDb());
	await memoryDb().query(
		"INSERT INTO projects (id, name) VALUES ($1, 'p'), ($2, 'q')",
		[PROJECT, OTHER_PROJECT]
	);
	await memoryDb().query(
		`INSERT INTO modules (id, project_id, parent_id, name) VALUES
		($1, $5, NULL, '支付'), ($2, $5, $1, '退款'), ($3, $5, $2, '部分退款'),
		($4, $6, NULL, '其他')`,
		[PAYMENT, REFUND, PARTIAL, OTHER_MODULE, PROJECT, OTHER_PROJECT]
	);
	await memoryDb().query(
		`INSERT INTO test_cases (project_id, module_id, name, tags) VALUES
		($1, $2, 'a', '["支付", "冒烟"]'), ($1, $3, 'b', '["退款", "冒烟"]'),
		($1, $3, 'c', '["退款"]'), ($1, $4, 'd', '["部分"]'),
		($5, $6, 'e', '["别的项目"]')`,
		[PROJECT, PAYMENT, REFUND, PARTIAL, OTHER_PROJECT, OTHER_MODULE]
	);
}, 60_000);

afterAll(async () => {
	await memoryDb().close();
});

describe("listProjectCaseTags", () => {
	it.each([
		[
			"没有模块：项目中全部用例的标签",
			undefined,
			["冒烟", "支付", "退款", "部分"],
		],
		[
			"上级模块：包含全部子模块，标签去重",
			PAYMENT,
			["冒烟", "支付", "退款", "部分"],
		],
		["中间的模块：包含子模块，不含上级模块", REFUND, ["冒烟", "退款", "部分"]],
		["最里面的子模块", PARTIAL, ["部分"]],
		["别的项目的模块：没有标签", OTHER_MODULE, []],
	])("%s", async (_name, moduleId, expected) => {
		const tags = await listProjectCaseTags(PROJECT, moduleId);
		expect([...tags].sort()).toEqual([...expected].sort());
	});
});
