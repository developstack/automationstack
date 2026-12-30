import type { PublicUser } from "@automationstack/db/schema/users";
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
import { type FormEvent, useCallback, useState } from "react";
import { toast } from "sonner";

import { PlatformUserField } from "@/components/platform-users/platform-user-field";
import { PlatformUserFormError } from "@/components/platform-users/platform-user-form-error";
import { validateEmail } from "@/components/platform-users/platform-user-meta";
import { useCloseOnDismiss } from "@/components/use-close-on-dismiss";
import { orpc } from "@/utils/orpc";

interface SetEmailFormProps {
	onClose: () => void;
	user: PublicUser;
}

/** 可以留空：留空表示清空邮箱。 */
function emailError(value: string): string | null {
	return value.trim() === "" ? null : validateEmail(value);
}

function useSaveEmail({ onClose, user }: SetEmailFormProps) {
	const queryClient = useQueryClient();
	return useMutation(
		orpc.users.setEmail.mutationOptions({
			meta: { suppressErrorToast: true },
			onSuccess: () => {
				queryClient.invalidateQueries({
					queryKey: orpc.users.listWithProjects.key(),
				});
				toast.success(`已保存「${user.username}」的邮箱`);
				onClose();
			},
		})
	);
}

function SetEmailForm({ onClose, user }: SetEmailFormProps) {
	const [email, setEmail] = useState(user.email ?? "");
	const [submitted, setSubmitted] = useState(false);
	const save = useSaveEmail({ onClose, user });
	const { mutate } = save;
	const handleSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			setSubmitted(true);
			if (emailError(email) === null) {
				mutate({
					email: email.trim() === "" ? null : email,
					id: user.id,
				});
			}
		},
		[email, mutate, user.id]
	);

	return (
		<form
			className="flex flex-col gap-4"
			noValidate={true}
			onSubmit={handleSubmit}
		>
			<PlatformUserField
				autoComplete="off"
				error={submitted ? emailError(email) : null}
				hint="留空时，用户登录后必须自己补充邮箱"
				id="set-user-email"
				label="邮箱"
				onChange={setEmail}
				type="email"
				value={email}
			/>
			<PlatformUserFormError message={save.error?.message} />
			<DialogFooter>
				<Button onClick={onClose} type="button" variant="outline">
					取消
				</Button>
				<Button disabled={save.isPending} type="submit">
					{save.isPending ? "保存中…" : "保存"}
				</Button>
			</DialogFooter>
		</form>
	);
}

interface SetEmailDialogProps {
	onClose: () => void;
	user: PublicUser | null;
}

export function SetEmailDialog({ onClose, user }: SetEmailDialogProps) {
	const handleOpenChange = useCloseOnDismiss(onClose);

	return (
		<Dialog onOpenChange={handleOpenChange} open={user !== null}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>设置邮箱</DialogTitle>
					<DialogDescription>
						「{user?.username}」忘记密码时，重置链接发到这个邮箱。
					</DialogDescription>
				</DialogHeader>
				{user === null ? null : <SetEmailForm onClose={onClose} user={user} />}
			</DialogContent>
		</Dialog>
	);
}
