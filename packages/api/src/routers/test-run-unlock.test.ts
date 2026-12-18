import type { TestRun } from "@automationstack/db/schema/test-runs";
import type { UserRole } from "@automationstack/db/schema/users";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { callContext, testUser } from "../test-fixtures";
import { testRunUnlockProcedures } from "./test-run-unlock";

const mocks = vi.hoisted(() => ({
	isProjectMember: vi.fn(),
	publishInvalidate: vi.fn(),
	unlockTestRun: vi.fn(),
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
	() => ({ unlockTestRun: mocks.unlockTestRun })
);
vi.mock("../lib/realtime-publish", () => ({
	publishInvalidate: mocks.publishInvalidate,
}));

const PROJECT_ID = "55555555-5555-4555-8555-555555555555";
const RUN_ID = "44444444-4444-4444-8444-444444444444";
const CREATOR_ID = "22222222-2222-4222-8222-222222222222";
const viewer = testUser({ role: "member", username: "bob" });

const run = {
	createdBy: CREATOR_ID,
	id: RUN_ID,
	projectId: PROJECT_ID,
	status: "completed",
} as TestRun;

interface Viewer {
	id: string;
	isMember: boolean;
	platformRole: UserRole;
}

const memberViewer: Viewer = {
	id: viewer.id,
	isMember: true,
	platformRole: "member",
};

const adminViewer: Viewer = {
	...memberViewer,
	isMember: false,
	platformRole: "admin",
};

function unlockAs({ id, isMember, platformRole }: Viewer) {
	mocks.isProjectMember.mockResolvedValue(isMember);
	return call(
		testRunUnlockProcedures.unlock,
		{ runId: RUN_ID },
		{
			context: callContext({ ...viewer, id, role: platformRole }),
			path: ["testRuns", "unlock"],
		}
	);
}

beforeEach(() => {
	vi.clearAllMocks();
});

describe("testRuns.unlock：只有管理员可以解锁已提交的测试任务", () => {
	it("管理员（不在项目里）：解锁成功，并通知刷新", async () => {
		mocks.unlockTestRun.mockResolvedValue({ kind: "ok", run });
		await expect(unlockAs(adminViewer)).resolves.toEqual(run);
		expect(mocks.unlockTestRun).toHaveBeenCalledWith({
			actorId: adminViewer.id,
			runId: RUN_ID,
		});
		expect(mocks.publishInvalidate).toHaveBeenCalledTimes(1);
	});

	it.each<[string, Viewer]>([
		["项目成员", memberViewer],
		["创建者（普通用户）", { ...memberViewer, id: CREATOR_ID }],
	])("%s：FORBIDDEN，不写数据库", async (_name, who) => {
		await expect(unlockAs(who)).rejects.toMatchObject({
			code: "FORBIDDEN",
			message: "只有管理员可以解锁测试任务",
		});
		expect(mocks.unlockTestRun).not.toHaveBeenCalled();
	});

	it.each([
		[
			"没有提交",
			{ kind: "not-submitted", status: "completed" },
			"CONFLICT",
			"只有已提交的测试任务可以解锁",
		],
		[
			"已作废",
			{ kind: "voided", voidedAt: new Date() },
			"CONFLICT",
			"测试任务已作废，不能修改",
		],
		["已不存在", { kind: "not-found" }, "NOT_FOUND", "测试任务不存在"],
	])("%s：拒绝解锁", async (_name, result, code, message) => {
		mocks.unlockTestRun.mockResolvedValue(result);
		await expect(unlockAs(adminViewer)).rejects.toMatchObject({
			code,
			message,
		});
		expect(mocks.publishInvalidate).not.toHaveBeenCalled();
	});
});
