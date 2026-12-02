import { testRunStatusSchema } from "@automationstack/api/schemas/test-run";
import { TEST_RUN_PAGE_SIZE_OPTIONS } from "@automationstack/db/repositories/test-run-list-constants";
import { z } from "zod";

/** 地址中的每页条数必须是可以选择的值之一。 */
const pageSizeSchema = z
	.number()
	.refine((value) =>
		(TEST_RUN_PAGE_SIZE_OPTIONS as readonly number[]).includes(value)
	);

export const testRunsSearchSchema = z.object({
	runKeyword: z.string().optional(),
	/** 地址中的页码不合法时忽略，显示第 1 页。 */
	runPage: z.number().int().min(1).optional().catch(undefined),
	/** 地址中的每页条数不是可以选择的值时忽略，使用默认值。 */
	runPageSize: pageSizeSchema.optional().catch(undefined),
	runStatus: testRunStatusSchema.optional(),
});

export type TestRunsSearch = z.infer<typeof testRunsSearchSchema>;

/** 有没有筛选条件（状态或关键词）。分页不算筛选条件。 */
export function isFilteredRunSearch(search: TestRunsSearch): boolean {
	return search.runStatus !== undefined || search.runKeyword !== undefined;
}

export function testRunListInput(projectId: string, search: TestRunsSearch) {
	return {
		keyword: search.runKeyword,
		page: search.runPage,
		pageSize: search.runPageSize,
		projectId,
		status: search.runStatus,
	};
}
