import type { TestRunStatus } from "@automationstack/db/schema/test-runs";
import { describe, expect, it } from "vitest";

import {
	DURATION_UNKNOWN,
	formatDuration,
	runDuration,
	runDurationLabel,
} from "@/components/test-runs/run-duration";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const CREATED = new Date("2026-11-01T08:00:00Z");
const NOW = new Date(CREATED.getTime() + 3 * DAY);

function run(
	status: TestRunStatus,
	completedAfter: number | null = null,
	submittedAfter: number | null = null
) {
	const at = (offset: number | null) =>
		offset === null ? null : new Date(CREATED.getTime() + offset);
	return {
		completedAt: at(completedAfter),
		createdAt: CREATED,
		status,
		submittedAt: at(submittedAfter),
	};
}

describe("runDuration", () => {
	it.each([
		["已完成：创建到完成", run("completed", 2 * HOUR), 2 * HOUR],
		[
			"已提交：结束时间是完成时间，不是提交时间",
			run("submitted", 2 * HOUR, 2 * DAY),
			2 * HOUR,
		],
		["已提交但没有完成时间：用提交时间", run("submitted", null, DAY), DAY],
	])("%s", (_name, value, milliseconds) => {
		expect(runDuration(value, NOW)).toEqual({ kind: "finished", milliseconds });
	});

	it.each(["pending_review", "ready", "in_progress"] as const)(
		"%s：还没有结束，算到现在",
		(status) => {
			expect(runDuration(run(status), NOW)).toEqual({
				kind: "running",
				milliseconds: 3 * DAY,
			});
		}
	);

	it("已作废的测试任务没有耗时", () => {
		expect(runDuration(run("voided", HOUR), NOW)).toEqual({ kind: "voided" });
	});

	it("时间是字符串时也能计算，且不会是负数", () => {
		const value = {
			...run("completed"),
			completedAt: new Date(CREATED.getTime() - MINUTE).toISOString(),
			createdAt: CREATED.toISOString(),
		};
		expect(runDuration(value, NOW)).toEqual({
			kind: "finished",
			milliseconds: 0,
		});
	});
});

describe("formatDuration", () => {
	it.each([
		[30_000, "不到 1 分钟"],
		[MINUTE, "1 分钟"],
		[59 * MINUTE, "59 分钟"],
		[HOUR, "1 小时"],
		[HOUR + 5 * MINUTE, "1 小时 5 分钟"],
		[DAY, "1 天"],
		[2 * DAY + 3 * HOUR + 40 * MINUTE, "2 天 3 小时"],
	])("%i 毫秒显示成「%s」", (milliseconds, text) => {
		expect(formatDuration(milliseconds)).toBe(text);
	});
});

describe("runDurationLabel", () => {
	it.each([
		[{ kind: "finished", milliseconds: HOUR } as const, "1 小时"],
		[{ kind: "running", milliseconds: HOUR } as const, "已进行 1 小时"],
		[{ kind: "voided" } as const, DURATION_UNKNOWN],
	])("%o 显示成「%s」", (duration, text) => {
		expect(runDurationLabel(duration)).toBe(text);
	});
});
