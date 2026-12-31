import { Button } from "@automationstack/ui/components/button";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@automationstack/ui/components/empty";
import { Link } from "@tanstack/react-router";
import { MailPlusIcon } from "lucide-react";
import { useCallback, useState } from "react";

import { useSession } from "@/components/auth/use-session";
import { PageHeader } from "@/components/layout/page-header";
import { InviteUserDialog } from "@/components/platform-users/invite-user-dialog";
import { PendingInvitations } from "@/components/platform-users/pending-invitations";
import { PlatformUsersTable } from "@/components/platform-users/platform-users-table";
import { PlatformUsersTableSkeleton } from "@/components/platform-users/platform-users-table-skeleton";
import { PLATFORM_USERS_TITLE } from "@/components/platform-users/platform-users-title";

const USERS_INTRO =
	"管理员用邮件邀请用户，并可以设置邮箱、重置密码、调整平台角色、停用账号，以及增删项目归属。";

function PlatformUsersForbidden() {
	return (
		<Empty>
			<EmptyHeader>
				<EmptyTitle>需要管理员权限</EmptyTitle>
				<EmptyDescription>
					平台用户管理只对管理员开放。需要新账号、重置密码或调整项目归属，请联系管理员；也可以直接回到
					<Link className="underline underline-offset-4" to="/projects">
						项目列表
					</Link>
					。
				</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}

function PlatformUsersAdminView() {
	const [inviting, setInviting] = useState(false);
	const openInvite = useCallback(() => setInviting(true), []);
	const closeInvite = useCallback(() => setInviting(false), []);

	return (
		<>
			<PageHeader
				actions={
					<Button onClick={openInvite}>
						<MailPlusIcon data-icon="inline-start" />
						邀请用户
					</Button>
				}
				title={PLATFORM_USERS_TITLE}
			/>
			<p className="text-muted-foreground text-xs">{USERS_INTRO}</p>
			<PendingInvitations />
			<PlatformUsersTable />
			<InviteUserDialog onClose={closeInvite} open={inviting} />
		</>
	);
}

export function PlatformUsersPage() {
	const { isPending, user } = useSession();

	if (isPending || user?.role !== "admin") {
		return (
			<section className="flex flex-col gap-4">
				<PageHeader title={PLATFORM_USERS_TITLE} />
				{isPending ? (
					<PlatformUsersTableSkeleton />
				) : (
					<PlatformUsersForbidden />
				)}
			</section>
		);
	}
	return (
		<section className="flex flex-col gap-4">
			<PlatformUsersAdminView />
		</section>
	);
}
