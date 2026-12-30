import type { PendingInvitation } from "@automationstack/db/repositories/user-invitations-repository";
import { Badge } from "@automationstack/ui/components/badge";
import { Button } from "@automationstack/ui/components/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@automationstack/ui/components/table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";

import { formatDateTime } from "@/components/cases/case-meta";
import { PLATFORM_ROLE_LABEL } from "@/components/platform-users/platform-user-meta";
import { orpc } from "@/utils/orpc";

const HEADING_ID = "pending-invitations-heading";

function useInvitationActions({ email, id }: PendingInvitation) {
	const queryClient = useQueryClient();
	const refresh = () =>
		queryClient.invalidateQueries({
			queryKey: orpc.userInvitations.list.key(),
		});
	const resend = useMutation(
		orpc.userInvitations.resend.mutationOptions({
			meta: { failureAction: "重新发送邀请" },
			onSettled: refresh,
			onSuccess: () => toast.success(`邀请邮件已重新发送到 ${email}`),
		})
	);
	const revoke = useMutation(
		orpc.userInvitations.revoke.mutationOptions({
			meta: { failureAction: "撤销邀请" },
			onSettled: refresh,
			onSuccess: () => toast.success(`已撤销对 ${email} 的邀请`),
		})
	);
	const { mutate: resendMutate } = resend;
	const { mutate: revokeMutate } = revoke;
	return {
		isPending: resend.isPending || revoke.isPending,
		resend: useCallback(() => resendMutate({ id }), [id, resendMutate]),
		revoke: useCallback(() => revokeMutate({ id }), [id, revokeMutate]),
	};
}

function InvitationRow({ invitation }: { invitation: PendingInvitation }) {
	const actions = useInvitationActions(invitation);
	const expired = invitation.expiresAt.getTime() <= Date.now();

	return (
		<TableRow>
			<TableCell className="font-medium">{invitation.email}</TableCell>
			<TableCell>{PLATFORM_ROLE_LABEL[invitation.role]}</TableCell>
			<TableCell>
				<Badge variant={expired ? "outline" : "secondary"}>
					{expired ? "已过期" : "等待接受"}
				</Badge>
			</TableCell>
			<TableCell>{invitation.invitedByUsername ?? "—"}</TableCell>
			<TableCell className="text-muted-foreground tabular-nums">
				{formatDateTime(invitation.expiresAt)}
			</TableCell>
			<TableCell>
				<div className="flex justify-end gap-2">
					<Button
						aria-label={`重新发送对 ${invitation.email} 的邀请`}
						disabled={actions.isPending}
						onClick={actions.resend}
						size="sm"
						variant="outline"
					>
						重新发送
					</Button>
					<Button
						aria-label={`撤销对 ${invitation.email} 的邀请`}
						disabled={actions.isPending}
						onClick={actions.revoke}
						size="sm"
						variant="ghost"
					>
						撤销
					</Button>
				</div>
			</TableCell>
		</TableRow>
	);
}

/** 还没有接受的邀请。没有邀请时不显示。 */
export function PendingInvitations() {
	const { data } = useQuery(orpc.userInvitations.list.queryOptions());
	if (data === undefined || data.length === 0) {
		return null;
	}
	return (
		<section aria-labelledby={HEADING_ID} className="flex flex-col gap-2">
			<h2 className="font-medium text-sm" id={HEADING_ID}>
				待接受的邀请
			</h2>
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>邮箱</TableHead>
						<TableHead>平台角色</TableHead>
						<TableHead>状态</TableHead>
						<TableHead>邀请人</TableHead>
						<TableHead>有效期至</TableHead>
						<TableHead className="text-right">
							<span className="sr-only">操作</span>
						</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{data.map((invitation) => (
						<InvitationRow invitation={invitation} key={invitation.id} />
					))}
				</TableBody>
			</Table>
		</section>
	);
}
