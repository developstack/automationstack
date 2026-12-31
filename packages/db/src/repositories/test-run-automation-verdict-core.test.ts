import { expect, it } from "vitest";

import { partitionAutomationTargets } from "./test-run-automation-verdict-core";

const ITEM = { comment: null, result: "failed", runCaseId: "a" } as const;

it.each([
	["manual", "passed", false, false],
	["mcp", "passed", false, false],
	["mcp", "passed", true, true],
	["automation", "passed", false, true],
	[null, "untested", false, true],
] as const)(
	"来源 %s、结论 %s、overwriteManual=%s：自动化回写 %s",
	(executedVia, result, overwriteManual, written) => {
		const snapshots = new Map([
			["a", { comment: null, executedVia, id: "a", result }],
		]);
		expect(
			partitionAutomationTargets([ITEM], snapshots, overwriteManual)
		).toEqual(
			written
				? { skippedRunCaseIds: [], targets: [ITEM] }
				: { skippedRunCaseIds: ["a"], targets: [] }
		);
	}
);
