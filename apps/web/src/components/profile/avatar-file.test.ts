import { expect, it } from "vitest";

import { centerSquare } from "./avatar-file";

it.each([
	["横图", 400, 200, { size: 200, x: 100, y: 0 }],
	["竖图", 100, 300, { size: 100, x: 0, y: 100 }],
	["正方形", 50, 50, { size: 50, x: 0, y: 0 }],
])("%s：取中间最大的正方形", (_name, width, height, expected) => {
	expect(centerSquare(width, height)).toEqual(expected);
});
