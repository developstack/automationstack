import { isRedirect } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { submittedReportLoader } from "@/components/reports/submitted-report-loader";
import type { RouterAppContext } from "@/routes/__root";

const PARAMS = { projectId: "p1", runId: "r1" };

/* queryOptions 返回的对象带有假数据，ensureQueryData 直接返回这个数据。 */
function contextWithRunStatus(status: string): RouterAppContext {
	return {
		orpc: {
			projects: { get: { queryOptions: () => ({ data: { name: "支付" } }) } },
			testRuns: {
				report: { queryOptions: () => ({ data: { run: { status } } }) },
			},
		},
		queryClient: {
			ensureQueryData: (options: { data: unknown }) =>
				Promise.resolve(options.data),
		},
	} as unknown as RouterAppContext;
}

describe("submittedReportLoader", () => {
	it("已提交：返回项目名称", async () => {
		const data = await submittedReportLoader({
			context: contextWithRunStatus("submitted"),
			params: PARAMS,
		});
		expect(data).toEqual({ projectName: "支付" });
	});

	it.each(["pending_review", "ready", "in_progress", "completed", "voided"])(
		"状态是 %s：转到测试任务下的报告页",
		async (status) => {
			const result = submittedReportLoader({
				context: contextWithRunStatus(status),
				params: PARAMS,
			});
			const error = await result.catch((thrown: unknown) => thrown);
			expect(isRedirect(error)).toBe(true);
			expect(error).toMatchObject({
				options: {
					params: PARAMS,
					to: "/projects/$projectId/test-runs/$runId/report",
				},
			});
		}
	);
});
