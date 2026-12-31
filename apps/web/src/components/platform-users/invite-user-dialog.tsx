import type { UserRole } from "@automationstack/db/schema/users";
import { Button } from "@automationstack/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@automationstack/ui/components/dialog";
import { Link } from "@tanstack/react-router";
import { type FormEvent, useCallback, useMemo, useState } from "react";
import { toast } from "sonner";

import {
	parseInviteEmails,
	validateInviteEmails,
} from "@/components/platform-users/invite-emails";
import { InviteEmailsField } from "@/components/platform-users/invite-emails-field";
import { InviteResultSummary } from "@/components/platform-users/invite-result";
import { PlatformRoleField } from "@/components/platform-users/platform-role-field";
import {
	type InviteResult,
	useInviteUsers,
} from "@/components/platform-users/use-invite-users";
import { useCloseOnDismiss } from "@/components/use-close-on-dismiss";

type Inviter = ReturnType<typeof useInviteUsers>;

interface InviteFormProps {
	inviter: Inviter;
	onClose: () => void;
}

function useInviteForm({ inviter: { invite }, onClose }: InviteFormProps) {
	const [text, setText] = useState("");
	const [role, setRole] = useState<UserRole>("member");
	const [submitted, setSubmitted] = useState(false);
	const [result, setResult] = useState<InviteResult | null>(null);
	const emails = useMemo(() => parseInviteEmails(text), [text]);
	const problem = validateInviteEmails(emails);

	const handleSubmit = useCallback(
		async (event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			setSubmitted(true);
			if (problem !== null) {
				return;
			}
			setResult(null);
			const next = await invite(emails, role);
			if (next.sent === emails.length) {
				toast.success(
					emails.length === 1
						? `邀请邮件已发送到 ${emails[0]}`
						: `已发送 ${next.sent} 封邀请邮件`
				);
				onClose();
				return;
			}
			// 输入框只保留可以再次发送的邮箱。
			setText(next.retry.join("\n"));
			setSubmitted(false);
			setResult(next);
		},
		[emails, invite, onClose, problem, role]
	);

	return {
		emails,
		error: submitted ? problem : null,
		handleSubmit,
		result,
		role,
		setRole,
		setText,
		text,
	};
}

function submitLabel({ progress }: Inviter, count: number): string {
	if (progress !== null) {
		return progress.total === 1
			? "发送中…"
			: `发送中 ${progress.done}/${progress.total}`;
	}
	return count > 1 ? `发送 ${count} 封邀请` : "发送邀请";
}

function InviteUserForm({ inviter, onClose }: InviteFormProps) {
	const form = useInviteForm({ inviter, onClose });
	const sending = inviter.progress !== null;

	return (
		<form
			className="flex flex-col gap-4"
			noValidate={true}
			onSubmit={form.handleSubmit}
		>
			<InviteEmailsField
				count={form.emails.length}
				disabled={sending}
				error={form.error}
				onChange={form.setText}
				value={form.text}
			/>
			<PlatformRoleField
				id="invite-user-role"
				onChange={form.setRole}
				value={form.role}
			/>
			{form.result === null ? null : (
				<InviteResultSummary result={form.result} />
			)}
			<DialogFooter>
				<Button
					onClick={sending ? inviter.stop : onClose}
					type="button"
					variant="outline"
				>
					{sending ? "停止发送" : "关闭"}
				</Button>
				<Button disabled={sending} type="submit">
					{submitLabel(inviter, form.emails.length)}
				</Button>
			</DialogFooter>
		</form>
	);
}

interface InviteUserDialogProps {
	onClose: () => void;
	open: boolean;
}

export function InviteUserDialog({ onClose, open }: InviteUserDialogProps) {
	const inviter = useInviteUsers();
	const sending = inviter.progress !== null;
	// 发送时不关闭弹窗，否则看不到哪些邮箱失败。
	const handleDismiss = useCallback(() => {
		if (!sending) {
			onClose();
		}
	}, [onClose, sending]);
	const handleOpenChange = useCloseOnDismiss(handleDismiss);

	return (
		<Dialog onOpenChange={handleOpenChange} open={open}>
			<DialogContent showCloseButton={!sending}>
				<DialogHeader>
					<DialogTitle>邀请用户</DialogTitle>
					<DialogDescription>
						可以一次邀请多个人。对方打开邮件中的链接，自己设置用户名和密码。发送邮件前，先完成
						<Link className="underline underline-offset-4" to="/settings/mail">
							邮件设置
						</Link>
						。
					</DialogDescription>
				</DialogHeader>
				{open ? <InviteUserForm inviter={inviter} onClose={onClose} /> : null}
			</DialogContent>
		</Dialog>
	);
}
