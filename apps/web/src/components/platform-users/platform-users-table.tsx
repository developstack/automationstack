import type { UserWithProjects } from "@automationstack/db/repositories/users-with-projects-core";
import { Badge } from "@automationstack/ui/components/badge";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@automationstack/ui/components/empty";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@automationstack/ui/components/table";
import { useSuspenseQuery } from "@tanstack/react-query";
import { formatDateTime } from "@/components/cases/case-meta";
import { UserAvatar } from "@/components/layout/user-avatar";
import { PLATFORM_ROLE_LABEL } from "@/components/platform-users/platform-user-meta";
import { PlatformUserRowActions } from "@/components/platform-users/platform-user-row-actions";
import { UserProjectsCell } from "@/components/platform-users/user-projects-cell";
import { orpc } from "@/utils/orpc";

/** 没有密码的账号（以前的 Casdoor 账号）不能登录，管理员重置密码后才能使用。 */
const NO_PASSWORD_HINT = "未设置密码，重置密码后才能登录";

function PlatformUserRow({ row }: { row: UserWithProjects }) {
	const disabled = row.user.disabledAt !== null;

	return (
		<TableRow>
			<TableCell>
				<div className="flex items-center gap-2">
					<UserAvatar user={row.user} />
					<div className="flex flex-col">
						<span className="font-medium">{row.user.username}</span>
						<span className="text-muted-foreground text-xs">
							{row.user.email ?? "还没有邮箱"}
						</span>
					</div>
				</div>
			</TableCell>
			<TableCell>{PLATFORM_ROLE_LABEL[row.user.role]}</TableCell>
			<TableCell>
				<div className="flex flex-col items-start gap-1">
					<Badge variant={disabled ? "outline" : "secondary"}>
						{disabled ? "已停用" : "启用"}
					</Badge>
					{row.user.hasPassword ? null : (
						<span className="text-muted-foreground text-xs">
							{NO_PASSWORD_HINT}
						</span>
					)}
				</div>
			</TableCell>
			<TableCell>
				<UserProjectsCell projects={row.projects} />
			</TableCell>
			<TableCell className="text-muted-foreground tabular-nums">
				{formatDateTime(row.user.createdAt)}
			</TableCell>
			<TableCell className="text-right">
				<PlatformUserRowActions projects={row.projects} user={row.user} />
			</TableCell>
		</TableRow>
	);
}

function PlatformUsersEmpty() {
	return (
		<Empty>
			<EmptyHeader>
				<EmptyTitle>还没有用户</EmptyTitle>
				<EmptyDescription>点击「邀请用户」发送第一个邀请。</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}

export function PlatformUsersTable() {
	const usersQuery = useSuspenseQuery(
		orpc.users.listWithProjects.queryOptions()
	);

	if (usersQuery.data.length === 0) {
		return <PlatformUsersEmpty />;
	}

	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>用户名</TableHead>
					<TableHead>平台角色</TableHead>
					<TableHead>状态</TableHead>
					<TableHead>所属项目</TableHead>
					<TableHead>创建时间</TableHead>
					<TableHead className="text-right">
						<span className="sr-only">操作</span>
					</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{usersQuery.data.map((row) => (
					<PlatformUserRow key={row.user.id} row={row} />
				))}
			</TableBody>
		</Table>
	);
}
