import { Button } from "@automationstack/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@automationstack/ui/components/dialog";
import { Input } from "@automationstack/ui/components/input";
import { Label } from "@automationstack/ui/components/label";
import { useMutation } from "@tanstack/react-query";
import {
	type ChangeEvent,
	type FormEvent,
	useCallback,
	useId,
	useState,
} from "react";

import { FieldError } from "@/components/interaction/field-error";
import { useCloseOnDismiss } from "@/components/use-close-on-dismiss";
import type { VaultEntryItem } from "@/components/vault/vault-meta";
import { orpc } from "@/utils/orpc";

interface VaultRevealDialogProps {
	entry: VaultEntryItem;
	onClose: () => void;
	onRevealed: (value: string) => void;
	open: boolean;
	projectId: string;
}

type RevealFormProps = Omit<VaultRevealDialogProps, "open">;

function useRevealForm({ entry, onRevealed, projectId }: RevealFormProps) {
	const [password, setPassword] = useState("");
	// gcTime 为 0：关闭弹窗后，密码和值不留在 mutation 缓存中。
	const { error, isPending, mutate, reset } = useMutation(
		orpc.vault.reveal.mutationOptions({
			gcTime: 0,
			meta: { suppressErrorToast: true },
			onSuccess: ({ value }) => onRevealed(value),
		})
	);
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			setPassword(event.target.value);
			reset();
		},
		[reset]
	);
	const handleSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			if (password !== "" && !isPending) {
				mutate({ id: entry.id, password, projectId });
			}
		},
		[entry.id, isPending, mutate, password, projectId]
	);
	return {
		error: error?.message ?? null,
		handleChange,
		handleSubmit,
		isPending,
		password,
	};
}

function RevealForm(props: RevealFormProps) {
	const form = useRevealForm(props);
	const inputId = useId();
	const errorId = useId();

	return (
		<form
			className="flex flex-col gap-4"
			noValidate={true}
			onSubmit={form.handleSubmit}
		>
			<div className="flex flex-col gap-2">
				<Label htmlFor={inputId}>登录密码</Label>
				<Input
					aria-describedby={form.error === null ? undefined : errorId}
					aria-invalid={form.error !== null}
					autoComplete="current-password"
					id={inputId}
					onChange={form.handleChange}
					readOnly={form.isPending}
					type="password"
					value={form.password}
				/>
				<FieldError id={errorId} message={form.error} />
			</div>
			<DialogFooter>
				<Button onClick={props.onClose} type="button" variant="outline">
					取消
				</Button>
				<Button
					disabled={form.password === ""}
					pending={form.isPending}
					type="submit"
				>
					查看
				</Button>
			</DialogFooter>
		</form>
	);
}

/** 查看隐藏的值之前，输入自己的登录密码。 */
export function VaultRevealDialog({ open, ...props }: VaultRevealDialogProps) {
	const handleOpenChange = useCloseOnDismiss(props.onClose);
	return (
		<Dialog onOpenChange={handleOpenChange} open={open}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>查看「{props.entry.name}」的值</DialogTitle>
					<DialogDescription>
						输入你的登录密码。值显示 30 秒，然后自动隐藏。
					</DialogDescription>
				</DialogHeader>
				{open ? <RevealForm {...props} /> : null}
			</DialogContent>
		</Dialog>
	);
}
