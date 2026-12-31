import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { callContext, testUser } from "../test-fixtures";
import { testRunCaseOrderProcedures } from "./test-run-case-order";

const mocks = vi.hoisted(() => ({
	isProjectMember: vi.fn(),
	publishInvalidate: vi.fn(),
	reorderRunCases: vi.fn(),
}));

vi.mock("@automationstack/db", () => ({ db: {} }));
vi.mock("@automationstack/db/repositories/project-members-repository", () => ({
	isProjectMember: mocks.isProjectMember,
}));
vi.mock("@automationstack/db/repositories/project-scope-repository", () => ({
	getProjectIdByRunId: () => Promise.resolve("p1"),
}));
vi.mock("@automationstack/db/repositories/test-run-case-order", () => ({
	reorderRunCases: mocks.reorderRunCases,
}));
vi.mock("../lib/realtime-publish", () => ({
	publishInvalidate: mocks.publishInvalidate,
}));

const input = {
	runCaseIds: [
		"66666666-6666-4666-8666-666666666666",
		"77777777-7777-4777-8777-777777777777",
	],
	runId: "44444444-4444-4444-8444-444444444444",
};
const reorder = () =>
	call(testRunCaseOrderProcedures.reorderCases, input, {
		context: callContext(testUser({ role: "tester" })),
		path: ["testRuns", "reorderCases"],
	});

beforeEach(() => {
	vi.clearAllMocks();
	mocks.isProjectMember.mockResolvedValue(true);
});

describe("testRuns.reorderCases：用例的顺序", () => {
	it.each([
		[true, 1],
		[false, 0],
	])("changed %s: notifies other viewers %i times", async (changed, times) => {
		const run = { id: input.runId, projectId: "p1" };
		mocks.reorderRunCases.mockResolvedValue({ changed, kind: "ok", run });
		await expect(reorder()).resolves.toEqual({ changed });
		expect(mocks.reorderRunCases).toHaveBeenCalledWith(input);
		expect(mocks.publishInvalidate).toHaveBeenCalledTimes(times);
	});

	it.each([
		[{ kind: "locked", submittedAt: new Date() }, "CONFLICT"],
		[{ kind: "not-found" }, "NOT_FOUND"],
	])("maps %j to %s", async (rejection, code) => {
		mocks.reorderRunCases.mockResolvedValue(rejection);
		await expect(reorder()).rejects.toMatchObject({ code });
	});

	it("rejects a user who is not a member of the project", async () => {
		mocks.isProjectMember.mockResolvedValue(false);
		await expect(reorder()).rejects.toMatchObject({ code: "FORBIDDEN" });
		expect(mocks.reorderRunCases).not.toHaveBeenCalled();
	});
});
