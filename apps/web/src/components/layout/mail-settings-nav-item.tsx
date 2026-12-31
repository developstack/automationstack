import {
	SidebarMenuButton,
	SidebarMenuItem,
} from "@automationstack/ui/components/sidebar-menu";
import { Link } from "@tanstack/react-router";
import { MailIcon } from "lucide-react";

export function MailSettingsNavItem({ pathname }: { pathname: string }) {
	return (
		<SidebarMenuItem>
			<SidebarMenuButton
				aria-label="邮件设置"
				isActive={pathname.startsWith("/settings/mail")}
				render={<Link to="/settings/mail" />}
				tooltip="邮件设置"
			>
				<MailIcon aria-hidden="true" />
				<span>邮件设置</span>
			</SidebarMenuButton>
		</SidebarMenuItem>
	);
}
