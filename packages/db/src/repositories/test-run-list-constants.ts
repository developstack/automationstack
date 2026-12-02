/* 测试任务列表的常量。网页端也导入这个文件，所以这里不能导入 drizzle-orm 或数据表。 */

/** 默认的每页条数。 */
export const TEST_RUN_PAGE_SIZE = 20;

/** 每页条数的上限。接口不接受更大的值。 */
export const TEST_RUN_MAX_PAGE_SIZE = 100;

const SMALL_PAGE_SIZE = 10;
const LARGE_PAGE_SIZE = 50;

/** 用户可以选择的每页条数。 */
export const TEST_RUN_PAGE_SIZE_OPTIONS = [
	SMALL_PAGE_SIZE,
	TEST_RUN_PAGE_SIZE,
	LARGE_PAGE_SIZE,
	TEST_RUN_MAX_PAGE_SIZE,
] as const;
