import { call } from "@orpc/server";
import { expect, it, vi } from "vitest";

import { protectedProcedure } from "../index";
import { callContext, testUser } from "../test-fixtures";
import { EMAIL_REQUIRED, EMAIL_REQUIRED_STATUS } from "./email-gate";

vi.mock("@automationstack/db/repositories/project-members-repository", () => ({
	isProjectMember: vi.fn(),
}));

const probe = protectedProcedure.handler(() => "ok");

const callAs = (emailRequired: boolean, path: string[]) =>
	call(probe, undefined, {
		context: { ...callContext(testUser()), emailRequired },
		path,
	});

it.each([
	["不需要补充邮箱", false, ["projects", "list"]],
	["发送验证邮件", true, ["profile", "requestEmailChange"]],
	["修改密码", true, ["auth", "changePassword"]],
	["修改邮件设置", true, ["mailSettings", "save"]],
])("放行：%s", async (_name, emailRequired, path) => {
	await expect(callAs(emailRequired, path)).resolves.toBe("ok");
});

it.each([
	["projects", "list"],
	["profile", "setUsername"],
])("必须补充邮箱时拦截 %s.%s", async (...path) => {
	await expect(callAs(true, path)).rejects.toMatchObject({
		code: EMAIL_REQUIRED,
		status: EMAIL_REQUIRED_STATUS,
	});
});
