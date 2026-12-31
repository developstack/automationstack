import type { UserProjectMembership } from "@automationstack/db/repositories/users-with-projects-core";
import type { PublicUser, UserRole } from "@automationstack/db/schema/users";
import { Button } from "@automationstack/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@automationstack/ui/components/dropdown-menu";
import { MoreHorizontalIcon } from "lucide-react";
import { useCallback, useState } from "react";

import { ManageUserProjectsDialog } from "@/components/platform-users/manage-user-projects-dialog";
import { PlatformUserConfirmDialog } from "@/components/platform-users/platform-user-confirm-dialog";
import { roleChangeTargets } from "@/components/platform-users/platform-user-meta";
import { PlatformUserRoleChangeItem } from "@/components/platform-users/platform-user-role-change-item";
import { ResetPasswordDialog } from "@/components/platform-users/reset-password-dialog";
import { SetEmailDialog } from "@/components/platform-users/set-email-dialog";
import { usePlatformUserActions } from "@/components/platform-users/use-platform-user-actions";

interface PlatformUserActionsMenuProps {
	onDisable: () => void;
	onManageProjects: () => void;
	onReset: () => void;
	onRestore: () => void;
	onSetEmail: () => void;
	onSetRole: (role: UserRole) => void;
	user: PublicUser;
}

type AccountActionItemsProps = Omit<
	PlatformUserActionsMenuProps,
	"onManageProjects"
>;

/** 设置邮箱、重置密码、修改平台角色、停用和恢复。 */
function AccountActionItems({
	onDisable,
	onReset,
	onRestore,
	onSetEmail,
	onSetRole,
	user,
}: AccountActionItemsProps) {
	return (
		<DropdownMenuGroup>
			<DropdownMenuItem onClick={onSetEmail}>设置邮箱</DropdownMenuItem>
			<DropdownMenuItem onClick={onReset}>重置密码</DropdownMenuItem>
			{roleChangeTargets(user.role).map((role) => (
				<PlatformUserRoleChangeItem
					key={role}
					onSetRole={onSetRole}
					role={role}
				/>
			))}
			{user.disabledAt === null ? (
				<DropdownMenuItem onClick={onDisable} variant="destructive">
					停用
				</DropdownMenuItem>
			) : (
				<DropdownMenuItem onClick={onRestore}>恢复</DropdownMenuItem>
			)}
		</DropdownMenuGroup>
	);
}

function PlatformUserActionsMenu({
	onManageProjects,
	...items
}: PlatformUserActionsMenuProps) {
	const { user } = items;
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						aria-label={`用户「${user.username}」操作`}
						size="icon-xs"
						variant="ghost"
					>
						<MoreHorizontalIcon />
					</Button>
				}
			/>
			<DropdownMenuContent align="end">
				<DropdownMenuItem onClick={onManageProjects}>
					管理项目归属
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<AccountActionItems {...items} />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

interface PlatformUserRowActionsProps {
	projects: readonly UserProjectMembership[];
	user: PublicUser;
}

export function PlatformUserRowActions({
	projects,
	user,
}: PlatformUserRowActionsProps) {
	const actions = usePlatformUserActions(user);
	const { open } = actions;
	const [resetting, setResetting] = useState(false);
	const [managing, setManaging] = useState(false);
	const [settingEmail, setSettingEmail] = useState(false);
	const openSetEmail = useCallback(() => setSettingEmail(true), []);
	const closeSetEmail = useCallback(() => setSettingEmail(false), []);
	const openReset = useCallback(() => setResetting(true), []);
	const closeReset = useCallback(() => setResetting(false), []);
	const openManage = useCallback(() => setManaging(true), []);
	const closeManage = useCallback(() => setManaging(false), []);
	const askDisable = useCallback(() => open({ kind: "disable" }), [open]);
	const askRestore = useCallback(() => open({ kind: "restore" }), [open]);
	const askSetRole = useCallback(
		(role: UserRole) => open({ kind: "set-role", role }),
		[open]
	);

	return (
		<>
			<PlatformUserActionsMenu
				onDisable={askDisable}
				onManageProjects={openManage}
				onReset={openReset}
				onRestore={askRestore}
				onSetEmail={openSetEmail}
				onSetRole={askSetRole}
				user={user}
			/>
			<PlatformUserConfirmDialog actions={actions} user={user} />
			<SetEmailDialog
				onClose={closeSetEmail}
				user={settingEmail ? user : null}
			/>
			<ResetPasswordDialog
				onClose={closeReset}
				user={resetting ? user : null}
			/>
			<ManageUserProjectsDialog
				memberships={projects}
				onClose={closeManage}
				user={managing ? user : null}
			/>
		</>
	);
}
