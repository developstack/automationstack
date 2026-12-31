import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { AuthPage } from "@/components/auth/auth-card";
import { VerifyEmailPanel } from "@/components/auth/verify-email-panel";

export const Route = createFileRoute("/verify-email")({
	component: VerifyEmailPage,
	head: () => ({ meta: [{ title: "验证邮箱 · 测试用例平台" }] }),
	validateSearch: z.object({ token: z.string().catch("") }),
});

function VerifyEmailPage() {
	const { token } = Route.useSearch();
	return (
		<AuthPage>
			<VerifyEmailPanel token={token} />
		</AuthPage>
	);
}
