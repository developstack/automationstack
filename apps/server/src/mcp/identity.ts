import type { Context } from "@automationstack/api/context";
import { MCP_CLIENT_ID } from "@automationstack/api/lib/verdict-source";
import type { User } from "@automationstack/db/schema/users";

export function mcpContext(user: User, secure: boolean): Context {
	return {
		actor: { clientId: MCP_CLIENT_ID, name: user.username },
		cookies: [],
		emailRequired: false,
		secure,
		user,
	};
}
