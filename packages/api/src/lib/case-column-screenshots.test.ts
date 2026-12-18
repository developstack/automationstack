import { describe, expect, it } from "vitest";

import {
	caseContentPatchSchema,
	importCaseSchema,
	MAX_COLUMN_SCREENSHOTS,
} from "../schemas/case";
import {
	columnScreenshotIds,
	foreignScreenshotIds,
} from "./case-column-screenshots";

const shot = (n: number) =>
	`00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const step = (groups: {
	actionScreenshots?: string[];
	expectedScreenshots?: string[];
}) => ({ expected: "", id: "s1", step: "", ...groups });

describe("columnScreenshotIds / foreignScreenshotIds", () => {
	const steps = [
		step({ actionScreenshots: [shot(1)], expectedScreenshots: [shot(2)] }),
		step({}),
		step({ expectedScreenshots: [shot(2), shot(3)] }),
	];

	it("lists every id of both groups once, in order, and treats a missing group as empty", () => {
		expect(columnScreenshotIds(steps)).toEqual([shot(1), shot(2), shot(3)]);
		expect(columnScreenshotIds(undefined)).toEqual([]);
	});

	it.each([
		["all owned", [shot(1), shot(2), shot(3)], []],
		["one foreign in each group", [shot(2)], [shot(1), shot(3)]],
		["none owned", [], [shot(1), shot(2), shot(3)]],
	])("%s", (_name, owned, expected) => {
		expect(foreignScreenshotIds(steps, new Set(owned))).toEqual(expected);
	});
});

describe("step screenshot schema", () => {
	const full = Array.from({ length: MAX_COLUMN_SCREENSHOTS }, (_, index) =>
		shot(index)
	);
	const overLimit = [...full, shot(MAX_COLUMN_SCREENSHOTS)];

	it.each<[string, unknown, boolean]>([
		["accepts a step without screenshots", step({}), true],
		[
			`accepts ${MAX_COLUMN_SCREENSHOTS} screenshots in each group`,
			step({ actionScreenshots: full, expectedScreenshots: full }),
			true,
		],
		...(["actionScreenshots", "expectedScreenshots"] as const).flatMap(
			(key) =>
				[
					[
						`rejects ${MAX_COLUMN_SCREENSHOTS + 1} ${key}`,
						step({ [key]: overLimit }),
						false,
					],
					[
						`rejects a duplicate id in ${key}`,
						step({ [key]: [shot(1), shot(1)] }),
						false,
					],
					[
						`rejects an id that is not a uuid in ${key}`,
						step({ [key]: ["local:1"] }),
						false,
					],
				] as [string, unknown, boolean][]
		),
	])("%s", (_name, value, ok) => {
		const parsed = caseContentPatchSchema.safeParse({ steps: [value] });
		expect(parsed.success).toBe(ok);
	});

	it("names the group in the error message", () => {
		const parsed = caseContentPatchSchema.safeParse({
			steps: [step({ expectedScreenshots: overLimit })],
		});
		expect(parsed.error?.issues[0]?.message).toBe(
			`每个步骤最多 ${MAX_COLUMN_SCREENSHOTS} 张预期截图`
		);
	});

	it("import keeps both groups as upload tokens, so a missing group keeps the stored screenshots", () => {
		const groups = { actionScreenshots: ["token-1"], expectedScreenshots: [] };
		const parsed = importCaseSchema.parse({
			moduleId: shot(0),
			name: "导入的用例",
			steps: [step(groups), { ...step({}), extra: 1 }],
		});
		expect(parsed.steps).toEqual([step(groups), step({})]);
	});

	it.each([
		[
			`${MAX_COLUMN_SCREENSHOTS + 1} tokens`,
			Array.from({ length: MAX_COLUMN_SCREENSHOTS + 1 }, (_, n) => `t${n}`),
			`每个步骤最多 ${MAX_COLUMN_SCREENSHOTS} 张操作截图`,
		],
		["a duplicate token", ["t1", "t1"], "操作截图中有重复的上传凭证"],
		["an empty token", [""], "上传凭证不能为空"],
	])("import rejects %s in a group", (_name, actionScreenshots, message) => {
		const parsed = importCaseSchema.safeParse({
			moduleId: shot(0),
			name: "导入的用例",
			steps: [step({ actionScreenshots })],
		});
		expect(parsed.error?.issues[0]?.message).toBe(message);
	});
});
