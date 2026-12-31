import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { migrateAll } from "../migration-harness";
import { reorderRunCases } from "./test-run-case-order";
import { listTestRunEvents } from "./test-run-status-repository";
import {
	markTestRunReviewed,
	unmarkTestRunReviewed,
} from "./test-run-transitions-repository";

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

const id = (suffix: string) =>
	`40000000-0000-4000-8000-${suffix.padStart(12, "0")}`;
const PROJECT = id("1");
const MODULE = id("2");
const RUN = id("3");
const SUBMITTED_RUN = id("4");
const CASES = ["a1", "a2", "a3", "a4"].map(id);
const [A, B, C, D] = CASES as [string, string, string, string];

function memoryDb(): PGlite {
	if (memory.client === null) {
		throw new Error("内存数据库还没有创建");
	}
	return memory.client;
}

async function savedOrder() {
	const { rows } = await memoryDb().query<{ id: string; sort_order: number }>(
		"SELECT id, sort_order FROM test_run_cases WHERE run_id = $1 ORDER BY sort_order, created_at",
		[RUN]
	);
	return rows.map((row) => [row.id, row.sort_order]);
}

beforeAll(async () => {
	const client = memoryDb();
	await migrateAll(client);
	await client.query("INSERT INTO projects (id, name) VALUES ($1, '项目')", [
		PROJECT,
	]);
	await client.query(
		"INSERT INTO modules (id, project_id, name) VALUES ($1, $2, '支付')",
		[MODULE, PROJECT]
	);
	await client.query(
		`INSERT INTO test_runs (id, project_id, name, status, submitted_at)
		VALUES ($1, $3, '回归', 'pending_review', NULL), ($2, $3, '已提交', 'submitted', now())`,
		[RUN, SUBMITTED_RUN, PROJECT]
	);
	// 位置有空缺（移出过用例），C 和 D 的位置相同，按加入时间排列
	await client.query(
		`WITH added AS (
			INSERT INTO test_cases (id, project_id, module_id, name)
			SELECT unnest($1::uuid[]), $2, $3, '用例' RETURNING id
		) SELECT count(*) FROM added`,
		[CASES, PROJECT, MODULE]
	);
	await client.query(
		`INSERT INTO test_run_cases (id, run_id, case_id, sort_order, created_at)
		SELECT id, $2, id, position, '2026-01-01'::timestamptz + rank * interval '1 minute'
		FROM unnest($1::uuid[], ARRAY[0, 2, 5, 5], ARRAY[1, 2, 3, 4]) AS row (id, position, rank)`,
		[CASES, RUN]
	);
}, 60_000);

afterAll(async () => {
	await memoryDb().close();
});

describe("reorderRunCases", () => {
	it("moves only the given cases, and repairs gaps and equal positions", async () => {
		await expect(
			reorderRunCases({ runCaseIds: [D, B], runId: RUN })
		).resolves.toMatchObject({ changed: true, kind: "ok" });
		expect(await savedOrder()).toEqual([
			[A, 0],
			[D, 1],
			[C, 2],
			[B, 3],
		]);
	});

	it("writes nothing when the order is the same", async () => {
		await expect(
			reorderRunCases({ runCaseIds: [D, B], runId: RUN })
		).resolves.toMatchObject({ changed: false, kind: "ok" });
	});

	it.each([
		[SUBMITTED_RUN, "locked"],
		[id("99"), "not-found"],
	])("rejects the run %s: %s", async (runId, kind) => {
		await expect(
			reorderRunCases({ runCaseIds: [A, B], runId })
		).resolves.toMatchObject({ kind });
	});
});

it("keeps each review comment after the run returns to pending review", async () => {
	const action = { actorId: null, runId: RUN };
	await markTestRunReviewed({ ...action, comment: "补充退款用例" });
	await unmarkTestRunReviewed(action);
	await markTestRunReviewed({ ...action, comment: null });
	const events = await listTestRunEvents(RUN);
	expect(events.map(({ event }) => [event.toStatus, event.reason])).toEqual([
		["ready", null],
		["pending_review", null],
		["ready", "补充退款用例"],
	]);
});
