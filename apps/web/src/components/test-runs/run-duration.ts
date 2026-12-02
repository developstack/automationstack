import type { TestRunStatus } from "@automationstack/db/schema/test-runs";

type Instant = Date | string;

interface RunTimes {
	completedAt: Instant | null;
	createdAt: Instant;
	status: TestRunStatus;
	submittedAt: Instant | null;
}

/**
 * 测试任务的执行耗时：从创建测试任务开始，到全部用例有结论（状态变为「已完成」）结束。
 * 用例的结论改回「未测」后再测完，按最后一次测完计算。
 */
export type RunDuration =
	| { kind: "finished"; milliseconds: number }
	| { kind: "running"; milliseconds: number }
	| { kind: "voided" };

const MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const HOUR = MINUTES_PER_HOUR * MINUTE;
const DAY = HOURS_PER_DAY * HOUR;

export const DURATION_UNKNOWN = "—";

function toTime(value: Instant): number {
	return new Date(value).getTime();
}

function endOf(run: RunTimes): Instant | null {
	if (run.completedAt !== null) {
		return run.completedAt;
	}
	// 提交前必须已完成。旧数据没有完成时间时，用提交时间作为结束时间。
	return run.status === "submitted" ? run.submittedAt : null;
}

/** `now` 用于计算还没有结束的测试任务已经进行了多久。 */
export function runDuration(run: RunTimes, now: Date): RunDuration {
	if (run.status === "voided") {
		return { kind: "voided" };
	}
	const start = toTime(run.createdAt);
	const end = endOf(run);
	if (end === null) {
		return {
			kind: "running",
			milliseconds: Math.max(0, now.getTime() - start),
		};
	}
	return { kind: "finished", milliseconds: Math.max(0, toTime(end) - start) };
}

/** 只显示最大的两个单位，例如「2 天 3 小时」「1 小时 5 分钟」。 */
export function formatDuration(milliseconds: number): string {
	if (milliseconds < MINUTE) {
		return "不到 1 分钟";
	}
	const days = Math.floor(milliseconds / DAY);
	const hours = Math.floor((milliseconds % DAY) / HOUR);
	const minutes = Math.floor((milliseconds % HOUR) / MINUTE);
	if (days > 0) {
		return hours > 0 ? `${days} 天 ${hours} 小时` : `${days} 天`;
	}
	if (hours > 0) {
		return minutes > 0 ? `${hours} 小时 ${minutes} 分钟` : `${hours} 小时`;
	}
	return `${minutes} 分钟`;
}

export function runDurationLabel(duration: RunDuration): string {
	if (duration.kind === "voided") {
		return DURATION_UNKNOWN;
	}
	const text = formatDuration(duration.milliseconds);
	return duration.kind === "running" ? `已进行 ${text}` : text;
}
