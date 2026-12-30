import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AcceptInvitationPanel } from "@/components/auth/accept-invitation-panel";
import { AuthPage } from "@/components/auth/auth-card";

export const Route = createFileRoute("/accept-invitation")({
	component: AcceptInvitationPanelPage,
	head: () => ({ meta: [{ title: "接受邀请 · 测试用例平台" }] }),
	validateSearch: z.object({ token: z.string().catch("") }),
});

function AcceptInvitationPanelPage() {
	const { token } = Route.useSearch();
	return (
		<AuthPage>
			<AcceptInvitationPanel token={token} />
		</AuthPage>
	);
}
