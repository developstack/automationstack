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
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type FormEvent, useCallback, useState } from "react";
import { toast } from "sonner";

import { PlatformRoleField } from "@/components/platform-users/platform-role-field";
import { PlatformUserField } from "@/components/platform-users/platform-user-field";
import { PlatformUserFormError } from "@/components/platform-users/platform-user-form-error";
import { validateEmail } from "@/components/platform-users/platform-user-meta";
import { useCloseOnDismiss } from "@/components/use-close-on-dismiss";
import { orpc } from "@/utils/orpc";

function useInviteUser(onClose: () => void) {
	const queryClient = useQueryClient();
	return useMutation(
		orpc.userInvitations.create.mutationOptions({
			meta: { suppressErrorToast: true },
			onSuccess: ({ email }) => {
				queryClient.invalidateQueries({
					queryKey: orpc.userInvitations.list.key(),
				});
				toast.success(`邀请邮件已发送到 ${email}`);
				onClose();
			},
		})
	);
}

function InviteUserForm({ onClose }: { onClose: () => void }) {
	const invite = useInviteUser(onClose);
	const [email, setEmail] = useState("");
	const [role, setRole] = useState<UserRole>("member");
	const [submitted, setSubmitted] = useState(false);
	const { mutate } = invite;
	const handleSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			setSubmitted(true);
			if (validateEmail(email) === null) {
				mutate({ email, role });
			}
		},
		[email, mutate, role]
	);

	return (
		<form
			className="flex flex-col gap-4"
			noValidate={true}
			onSubmit={handleSubmit}
		>
			<PlatformUserField
				autoComplete="off"
				error={submitted ? validateEmail(email) : null}
				hint="邀请链接发到这个邮箱，7 天内有效"
				id="invite-user-email"
				label="邮箱"
				onChange={setEmail}
				type="email"
				value={email}
			/>
			<PlatformRoleField
				id="invite-user-role"
				onChange={setRole}
				value={role}
			/>
			<PlatformUserFormError message={invite.error?.message} />
			<DialogFooter>
				<Button onClick={onClose} type="button" variant="outline">
					取消
				</Button>
				<Button disabled={invite.isPending} type="submit">
					{invite.isPending ? "发送中…" : "发送邀请"}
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
	const handleOpenChange = useCloseOnDismiss(onClose);

	return (
		<Dialog onOpenChange={handleOpenChange} open={open}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>邀请用户</DialogTitle>
					<DialogDescription>
						对方打开邮件中的链接，自己设置用户名和密码。发送邮件前，先完成
						<Link className="underline underline-offset-4" to="/settings/mail">
							邮件设置
						</Link>
						。
					</DialogDescription>
				</DialogHeader>
				{open ? <InviteUserForm onClose={onClose} /> : null}
			</DialogContent>
		</Dialog>
	);
}
