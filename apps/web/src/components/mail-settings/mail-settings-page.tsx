import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@automationstack/ui/components/empty";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useCallback } from "react";

import { useSession } from "@/components/auth/use-session";
import { MailSettingsForm } from "@/components/mail-settings/mail-settings-form";
import { MailSettingsSkeleton } from "@/components/mail-settings/mail-settings-skeleton";
import { SettingsSectionError } from "@/components/settings/settings-section-error";
import { orpc } from "@/utils/orpc";

function MailSettingsForbidden() {
	return (
		<Empty>
			<EmptyHeader>
				<EmptyTitle>需要管理员权限</EmptyTitle>
				<EmptyDescription>
					邮件设置只对管理员开放。可以回到
					<Link className="underline underline-offset-4" to="/projects">
						项目列表
					</Link>
					。
				</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}

function MailSettingsBody() {
	const query = useQuery(orpc.mailSettings.get.queryOptions());
	const { refetch } = query;
	const handleRetry = useCallback(() => {
		refetch();
	}, [refetch]);

	if (query.isPending) {
		return <MailSettingsSkeleton />;
	}
	if (query.data === undefined) {
		return <SettingsSectionError onRetry={handleRetry} />;
	}
	return <MailSettingsForm view={query.data} />;
}

export function MailSettingsPage() {
	const { isPending, user } = useSession();

	if (isPending) {
		return <MailSettingsSkeleton />;
	}
	if (user?.role !== "admin") {
		return <MailSettingsForbidden />;
	}
	return <MailSettingsBody />;
}
