import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@automationstack/ui/components/alert-dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useId } from "react";
import { toast } from "sonner";

import { FieldError } from "@/components/interaction/field-error";
import { useCloseOnDismiss } from "@/components/use-close-on-dismiss";
import type { VaultEntryItem } from "@/components/vault/vault-meta";
import { orpc } from "@/utils/orpc";

interface VaultDeleteDialogProps {
	entry: VaultEntryItem;
	onClose: () => void;
	open: boolean;
	projectId: string;
}

export function VaultDeleteDialog({
	entry,
	onClose,
	open,
	projectId,
}: VaultDeleteDialogProps) {
	const queryClient = useQueryClient();
	const errorId = useId();
	const { error, isPending, mutate } = useMutation(
		orpc.vault.remove.mutationOptions({
			meta: { suppressErrorToast: true },
			onSuccess: () => {
				queryClient.invalidateQueries({ queryKey: orpc.vault.list.key() });
				toast.success(`已删除「${entry.name}」`);
				onClose();
			},
		})
	);
	const handleOpenChange = useCloseOnDismiss(onClose);
	const confirm = useCallback(
		() => mutate({ id: entry.id, projectId }),
		[entry.id, mutate, projectId]
	);

	return (
		<AlertDialog onOpenChange={handleOpenChange} open={open}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>删除「{entry.name}」？</AlertDialogTitle>
					<AlertDialogDescription>
						删除后不能恢复，项目中的其他人也不能再使用它。
					</AlertDialogDescription>
				</AlertDialogHeader>
				<FieldError id={errorId} message={error?.message ?? null} />
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isPending}>取消</AlertDialogCancel>
					<AlertDialogAction
						disabled={isPending}
						onClick={confirm}
						variant="destructive"
					>
						删除
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
