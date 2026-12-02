import { redirect } from "@tanstack/react-router";

import {
	type ReportLoaderData,
	reportLoader,
} from "@/components/test-runs/report-loader";
import type { RouterAppContext } from "@/routes/__root";

/**
 * 测试报告列表中的报告页的数据。测试报告列表只列出已提交的报告。
 * 测试任务没有提交时，转到测试任务下的报告页，在那里可以提交报告。
 */
export async function submittedReportLoader(args: {
	context: RouterAppContext;
	params: { projectId: string; runId: string };
}): Promise<ReportLoaderData> {
	const data = await reportLoader(args);
	const report = await args.context.queryClient.ensureQueryData(
		args.context.orpc.testRuns.report.queryOptions({
			input: { runId: args.params.runId },
		})
	);
	if (report.run.status !== "submitted") {
		throw redirect({
			params: args.params,
			replace: true,
			to: "/projects/$projectId/test-runs/$runId/report",
		});
	}
	return data;
}
