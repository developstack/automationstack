import { EMAIL_REQUIRED } from "@automationstack/api/auth/email-gate";
import { PASSWORD_CHANGE_REQUIRED } from "@automationstack/api/auth/password-change-gate";
import type { UserRole } from "@automationstack/db/schema/users";
import { ORPCError } from "@orpc/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	accountSetupRedirect,
	isAccountSetupPathname,
	isAccountSetupRequiredError,
	notifyAccountSetupRequired,
	setAccountSetupRequiredHandler,
} from "./account-setup";
import { isUnauthorizedError } from "./session-expiry";

const user = (
	emailRequired: boolean,
	mustChangePassword = false,
	role: UserRole = "tester"
) => ({ emailRequired, mustChangePassword, role });

describe("accountSetupRedirect", () => {
	it.each([
		["都已完成：不跳转", user(false), "/projects", null],
		["先修改密码", user(true, true), "/add-email", "/change-password"],
		["再补充邮箱", user(true), "/projects", "/add-email"],
		["已经在目标页面", user(true), "/add-email/", null],
		[
			"管理员可以修改邮件设置",
			user(true, false, "admin"),
			"/settings/mail",
			null,
		],
		["非管理员不能", user(true), "/settings/mail", "/add-email"],
		[
			"必须修改密码的管理员不能",
			user(true, true, "admin"),
			"/settings/mail",
			"/change-password",
		],
	])("%s", (_name, current, pathname, expected) => {
		expect(accountSetupRedirect(current, pathname)).toBe(expected);
	});
});

it.each([
	["/change-password", true],
	["/add-email/", true],
	["/projects", false],
])("isAccountSetupPathname(%s) = %s", (pathname, expected) => {
	expect(isAccountSetupPathname(pathname)).toBe(expected);
});

describe("isAccountSetupRequiredError", () => {
	it.each([PASSWORD_CHANGE_REQUIRED, EMAIL_REQUIRED])(
		"认 %s，并且不当成会话过期",
		(code) => {
			const error = new ORPCError(code, { status: 403 });
			expect(isAccountSetupRequiredError(error)).toBe(true);
			expect(isUnauthorizedError(error)).toBe(false);
		}
	);

	it("不认其他错误", () => {
		expect(isAccountSetupRequiredError(new ORPCError("FORBIDDEN"))).toBe(false);
		expect(isAccountSetupRequiredError(new Error("x"))).toBe(false);
	});
});

describe("notifyAccountSetupRequired", () => {
	beforeEach(() => {
		setAccountSetupRequiredHandler(null);
	});

	it("同时多次触发只跳转一次，跳转结束后可以再次触发", async () => {
		let finish: () => void = () => undefined;
		const handler = vi.fn(
			() =>
				new Promise<void>((resolve) => {
					finish = resolve;
				})
		);
		setAccountSetupRequiredHandler(handler);

		notifyAccountSetupRequired();
		notifyAccountSetupRequired();
		expect(handler).toHaveBeenCalledTimes(1);

		finish();
		await vi.waitFor(() => {
			notifyAccountSetupRequired();
			expect(handler).toHaveBeenCalledTimes(2);
		});
	});

	it("没有处理器时不抛错", () => {
		expect(() => notifyAccountSetupRequired()).not.toThrow();
	});
});
