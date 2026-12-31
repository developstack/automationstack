import { expect, it } from "vitest";

import { verdictSource } from "./verdict-source";

it.each([
	[{ clientId: "mcp", name: "a" }, "mcp"],
	[{ clientId: "web-tab-1", name: "a" }, "manual"],
	[null, "manual"],
] as const)("%j 的判定记为 %s", (actor, source) => {
	expect(verdictSource(actor)).toBe(source);
});
