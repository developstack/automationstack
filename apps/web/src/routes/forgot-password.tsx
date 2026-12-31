import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/components/auth/auth-card";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const Route = createFileRoute("/forgot-password")({
	component: ForgotPasswordFormPage,
	head: () => ({ meta: [{ title: "忘记密码 · 测试用例平台" }] }),
});

function ForgotPasswordFormPage() {
	return (
		<AuthPage>
			<ForgotPasswordForm />
		</AuthPage>
	);
}
