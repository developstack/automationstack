import {
	SidebarMenuButton,
	SidebarMenuItem,
} from "@automationstack/ui/components/sidebar-menu";
import { Link } from "@tanstack/react-router";
import { KeyRoundIcon } from "lucide-react";

interface NavItemProps {
	pathname: string;
	projectId: string;
}

export function VaultNavItem({ pathname, projectId }: NavItemProps) {
	return (
		<SidebarMenuItem>
			<SidebarMenuButton
				aria-label="Vault"
				isActive={pathname.startsWith(`/projects/${projectId}/vault`)}
				render={<Link params={{ projectId }} to="/projects/$projectId/vault" />}
				tooltip="Vault"
			>
				<KeyRoundIcon aria-hidden="true" />
				<span>Vault</span>
			</SidebarMenuButton>
		</SidebarMenuItem>
	);
}
