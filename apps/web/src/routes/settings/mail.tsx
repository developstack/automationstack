import { createFileRoute } from "@tanstack/react-router";

import { MailSettingsPage } from "@/components/mail-settings/mail-settings-page";
import {
	MailSettingsPending,
	MailSettingsShell,
} from "@/components/mail-settings/mail-settings-shell";

export const Route = createFileRoute("/settings/mail")({
	component: MailSettingsRoute,
	head: () => ({ meta: [{ title: "邮件设置 · 测试用例平台" }] }),
	loader: async ({ context }) => {
		const user = await context.queryClient.ensureQueryData(
			context.orpc.auth.me.queryOptions()
		);
		if (user?.role === "admin") {
			await context.queryClient.ensureQueryData(
				context.orpc.mailSettings.get.queryOptions()
			);
		}
	},
	pendingComponent: MailSettingsPending,
});

function MailSettingsRoute() {
	return (
		<MailSettingsShell phase="ready">
			<MailSettingsPage />
		</MailSettingsShell>
	);
}
