import { call } from "@orpc/server";
import { describe, expect, it, vi } from "vitest";

import { callContext, testUser } from "../test-fixtures";
import { testRunsRouter } from "./test-runs";

const mocks = vi.hoisted(() => ({
	isProjectMember: vi.fn(),
	markTestRunReviewed: vi.fn(),
}));

vi.mock("@automationstack/db", () => ({ db: {} }));
vi.mock("@automationstack/db/repositories/project-members-repository", () => ({
	isProjectMember: mocks.isProjectMember,
}));
vi.mock("@automationstack/db/repositories/project-scope-repository", () => ({
	getProjectIdByRunId: () => Promise.resolve(PROJECT_ID),
}));
vi.mock(
	"@automationstack/db/repositories/test-run-transitions-repository",
	() => ({
		markTestRunReviewed: mocks.markTestRunReviewed,
		submitTestRun: vi.fn(),
		unmarkTestRunReviewed: vi.fn(),
		voidTestRun: vi.fn(),
	})
);
vi.mock("../lib/object-storage", () => ({ getObjectStorage: () => null }));
vi.mock("../lib/realtime-publish", () => ({ publishInvalidate: vi.fn() }));

const PROJECT_ID = "55555555-5555-4555-8555-555555555555";
const RUN_ID = "44444444-4444-4444-8444-444444444444";
const viewer = testUser({ role: "member", username: "bob" });

describe("testRuns.markReviewed：评审意见选填", () => {
	it.each([
		[undefined, null],
		["   ", null],
		["  补充退款用例  ", "补充退款用例"],
	])("%j 记为 %j", async (comment, recorded) => {
		mocks.isProjectMember.mockResolvedValue(true);
		mocks.markTestRunReviewed.mockResolvedValue({
			kind: "ok",
			run: { id: RUN_ID, projectId: PROJECT_ID },
		});
		await call(
			testRunsRouter.markReviewed,
			{ comment, runId: RUN_ID },
			{ context: callContext(viewer), path: ["testRuns", "markReviewed"] }
		);
		expect(mocks.markTestRunReviewed).toHaveBeenCalledWith({
			actorId: viewer.id,
			comment: recorded,
			runId: RUN_ID,
		});
	});
});
