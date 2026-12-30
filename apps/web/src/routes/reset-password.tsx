import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AuthPage } from "@/components/auth/auth-card";
import { ResetPasswordPanel } from "@/components/auth/reset-password-panel";

export const Route = createFileRoute("/reset-password")({
	component: ResetPasswordPanelPage,
	head: () => ({ meta: [{ title: "重置密码 · 测试用例平台" }] }),
	validateSearch: z.object({ token: z.string().catch("") }),
});

function ResetPasswordPanelPage() {
	const { token } = Route.useSearch();
	return (
		<AuthPage>
			<ResetPasswordPanel token={token} />
		</AuthPage>
	);
}
