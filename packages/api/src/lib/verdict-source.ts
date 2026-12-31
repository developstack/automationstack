import type { TestRunExecutedVia } from "@automationstack/db/schema/test-runs";

import type { Actor } from "../context";

/** MCP 请求的 clientId。 */
export const MCP_CLIENT_ID = "mcp";

/** 判定的方式：MCP 请求记为 mcp，网页请求记为 manual。自动化回写不使用这个函数。 */
export function verdictSource(actor: Actor | null): TestRunExecutedVia {
	return actor?.clientId === MCP_CLIENT_ID ? "mcp" : "manual";
}
