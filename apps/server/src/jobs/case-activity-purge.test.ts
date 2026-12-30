import type { PgBoss } from "pg-boss";
import { expect, test, vi } from "vitest";

const purge = vi.hoisted(() => vi.fn());

vi.mock(
	"@automationstack/db/repositories/case-activity-purge-repository",
	() => ({ purgeExpiredCaseActivities: purge })
);

vi.mock("@automationstack/env/server", () => ({
	env: { AUTO_SUBMIT_SCAN_TZ: "Asia/Shanghai" },
}));

const { registerCaseActivityPurge } = await import("./case-activity-purge");

test("每天清理一次；清理失败时只记录错误", async () => {
	const boss = { createQueue: vi.fn(), schedule: vi.fn(), work: vi.fn() };
	await registerCaseActivityPurge(boss as unknown as PgBoss);
	expect(boss.schedule).toHaveBeenCalledWith(
		"case-activity-purge",
		"30 3 * * *",
		undefined,
		{ tz: "Asia/Shanghai" }
	);
	const handler = boss.work.mock.calls[0]?.[1] as () => Promise<void>;
	const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
	const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

	purge.mockResolvedValueOnce(3);
	await handler();
	expect(log).toHaveBeenCalledWith("已删除 3 条过期的用例操作记录");

	purge.mockRejectedValueOnce(new Error("db down"));
	await expect(handler()).resolves.toBeUndefined();
	expect(error).toHaveBeenCalledOnce();

	log.mockRestore();
	error.mockRestore();
});
