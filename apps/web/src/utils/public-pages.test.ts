import { expect, it } from "vitest";

import { isPublicPathname } from "@/utils/public-pages";

it.each([
	["/login", true],
	["/accept-invitation", true],
	["/forgot-password/", true],
	["/reset-password", true],
	["/verify-email", true],
	["/add-email", false],
	["/", false],
	["/users", false],
	["/change-password", false],
	["/reset-password/other", false],
])("%s：没有登录能否打开：%s", (pathname, expected) => {
	expect(isPublicPathname(pathname)).toBe(expected);
});
