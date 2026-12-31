import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LoginPanelContent } from "@/components/auth/login-panel-content";
import type { LoginCredentials } from "@/components/auth/login-password-form";
import { renderRoutes } from "@/test-dom-fixtures";

type OnLogin = (credentials: LoginCredentials) => Promise<void>;

async function renderPanel(onLogin: OnLogin) {
	renderRoutes({
		initialPath: "/",
		routes: { "/": () => <LoginPanelContent onLogin={onLogin} /> },
	});
	await screen.findByLabelText("用户名");
}

describe("LoginPanelContent", () => {
	it("显示用户名密码表单和忘记密码的链接", async () => {
		await renderPanel(vi.fn<OnLogin>());

		expect(screen.getByLabelText("用户名")).toBeDefined();
		expect(screen.getByRole("button", { name: "登录" })).toBeDefined();
		expect(
			screen.getByRole("link", { name: "忘记密码？" }).getAttribute("href")
		).toBe("/forgot-password");
	});

	it("填写后提交：用 onLogin 发出请求并显示 loading", async () => {
		const onLogin = vi
			.fn<OnLogin>()
			.mockReturnValue(new Promise(() => undefined));
		await renderPanel(onLogin);

		fireEvent.change(screen.getByLabelText("用户名"), {
			target: { value: "admin" },
		});
		fireEvent.change(screen.getByLabelText("密码"), {
			target: { value: "s3cret" },
		});
		fireEvent.click(screen.getByRole("button", { name: "登录" }));

		expect(onLogin).toHaveBeenCalledWith({
			password: "s3cret",
			username: "admin",
		});
		expect(screen.getByRole("button", { name: "登录中…" })).toBeDefined();
	});
});
