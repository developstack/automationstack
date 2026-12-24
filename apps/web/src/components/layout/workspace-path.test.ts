import { describe, expect, it } from "vitest";

import {
	isNestedReportPath,
	isNestedTestRunPath,
	workspaceViewFor,
} from "@/components/layout/workspace-path";

describe("workspaceViewFor", () => {
	it.each([
		["/projects/p1", "list"],
		["/projects/p1/", "list"],
		["/projects/p1/mindmap", "mindmap"],
		["/projects/p1/overview", "overview"],
		["/projects/p1/test-runs", "testRuns"],
		["/projects/p1/test-runs/r1", "testRuns"],
		["/projects/p1/test-runs/r1/report", "testRuns"],
		["/projects/p1/reports", "reports"],
		["/projects/p1/reports/r1", "reports"],
		["/projects/p1/settings", "settings"],
		["/projects/p1/users", "users"],
		["/projects/p1/vault", "vault"],
	])("%s 属于 %s", (pathname, view) => {
		expect(workspaceViewFor(pathname)).toBe(view);
	});
});

describe("isNestedTestRunPath", () => {
	it.each([
		["/projects/p1/test-runs", false],
		["/projects/p1/test-runs/", false],
		["/projects/p1/test-runs/r1", true],
		["/projects/p1/test-runs/r1/", true],
		["/projects/p1/test-runs/r1/report", true],
		["/projects/p1/overview", false],
	])("%s → %s", (pathname, nested) => {
		expect(isNestedTestRunPath(pathname)).toBe(nested);
	});
});

describe("isNestedReportPath", () => {
	it.each([
		["/projects/p1/reports", false],
		["/projects/p1/reports/", false],
		["/projects/p1/reports/r1", true],
		["/projects/p1/reports/r1/", true],
		["/projects/p1/test-runs/r1/report", false],
		["/projects/p1/overview", false],
	])("%s → %s", (pathname, nested) => {
		expect(isNestedReportPath(pathname)).toBe(nested);
	});
});
