import { createFileRoute } from "@tanstack/react-router";

import { AddEmailPanel } from "@/components/auth/add-email-panel";
import { AuthPage } from "@/components/auth/auth-card";

export const Route = createFileRoute("/add-email")({
	component: AddEmailPage,
	head: () => ({ meta: [{ title: "补充邮箱 · 测试用例平台" }] }),
});

function AddEmailPage() {
	return (
		<AuthPage>
			<AddEmailPanel />
		</AuthPage>
	);
}
