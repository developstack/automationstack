import type { TestRun } from "@automationstack/db/schema/test-runs";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { callContext, testUser } from "../test-fixtures";
import { testRunsRouter } from "./test-runs";

const mocks = vi.hoisted(() => ({
	createTestRun: vi.fn(),
	createTestRunFromFailed: vi.fn(),
	listTestRuns: vi.fn(),
	publishInvalidate: vi.fn(),
}));

vi.mock("@automationstack/db", () => ({ db: {} }));
vi.mock("@automationstack/db/repositories/project-members-repository", () => ({
	isProjectMember: () => Promise.resolve(true),
}));
vi.mock("@automationstack/db/repositories/project-scope-repository", () => ({
	getProjectIdByRunId: () => Promise.resolve(PROJECT_ID),
}));
vi.mock("@automationstack/db/repositories/test-runs-repository", () => ({
	findTestRun: vi.fn(),
	listTestRuns: mocks.listTestRuns,
}));
vi.mock(
	"@automationstack/db/repositories/test-run-mutations-repository",
	() => ({
		createTestRun: mocks.createTestRun,
		createTestRunFromFailed: mocks.createTestRunFromFailed,
		updateTestRun: vi.fn(),
	})
);
vi.mock("../lib/object-storage", () => ({ getObjectStorage: vi.fn() }));
vi.mock("../lib/realtime-publish", () => ({
	publishInvalidate: mocks.publishInvalidate,
}));

const PROJECT_ID = "55555555-5555-4555-8555-555555555555";
const RUN_ID = "44444444-4444-4444-8444-444444444444";
const CASE_ID = "33333333-3333-4333-8333-333333333333";
const ASSIGNEE_ID = "66666666-6666-4666-8666-666666666666";
const viewer = testUser({ role: "member", username: "bob" });
const run = { id: RUN_ID, projectId: PROJECT_ID } as TestRun;

const callOptions = (name: string) => ({
	context: callContext(viewer),
	path: ["testRuns", name],
});

beforeEach(() => {
	vi.clearAllMocks();
});

it.each([
	["related", { scope: "related", userId: viewer.id }],
	[undefined, undefined],
] as const)(
	"testRuns.list：范围 %s 按当前用户筛选，不填时不筛选",
	async (scope, involving) => {
		mocks.listTestRuns.mockResolvedValue({ items: [] });
		await call(
			testRunsRouter.list,
			{ projectId: PROJECT_ID, scope },
			callOptions("list")
		);
		expect(mocks.listTestRuns).toHaveBeenCalledWith(
			PROJECT_ID,
			expect.objectContaining({ involving })
		);
	}
);

describe.each([
	[
		"create",
		mocks.createTestRun,
		() =>
			call(
				testRunsRouter.create,
				{
					assigneeId: ASSIGNEE_ID,
					caseIds: [CASE_ID],
					name: "回归",
					projectId: PROJECT_ID,
				},
				callOptions("create")
			),
	],
	[
		"createFromFailed",
		mocks.createTestRunFromFailed,
		() =>
			call(
				testRunsRouter.createFromFailed,
				{ assigneeId: ASSIGNEE_ID, name: "重测", sourceRunId: RUN_ID },
				callOptions("createFromFailed")
			),
	],
] as const)("testRuns.%s 的指派人", (_name, repo, invoke) => {
	it("把指派人和创建者交给仓库", async () => {
		repo.mockResolvedValue({ kind: "created", run });
		await expect(invoke()).resolves.toEqual(run);
		expect(repo).toHaveBeenCalledWith(
			expect.objectContaining({ assigneeId: ASSIGNEE_ID, createdBy: viewer.id })
		);
	});

	it("指派人不是项目成员或已停用时 BAD_REQUEST", async () => {
		repo.mockResolvedValue({ kind: "invalid-assignee" });
		await expect(invoke()).rejects.toMatchObject({
			code: "BAD_REQUEST",
			message: "指派的人不是项目成员，或账号已停用",
		});
		expect(mocks.publishInvalidate).not.toHaveBeenCalled();
	});
});
