import { Button } from "@automationstack/ui/components/button";
import { useCallback, useState } from "react";

import { VaultDeleteDialog } from "@/components/vault/vault-delete-dialog";
import { VaultEntryDialog } from "@/components/vault/vault-entry-dialog";
import type { VaultEntryItem } from "@/components/vault/vault-meta";

export function VaultRowActions({
	entry,
	projectId,
}: {
	entry: VaultEntryItem;
	projectId: string;
}) {
	const [dialog, setDialog] = useState<"delete" | "edit" | null>(null);
	const openEdit = useCallback(() => setDialog("edit"), []);
	const openDelete = useCallback(() => setDialog("delete"), []);
	const close = useCallback(() => setDialog(null), []);

	return (
		<>
			<Button
				aria-label={`编辑「${entry.name}」`}
				onClick={openEdit}
				size="sm"
				variant="ghost"
			>
				编辑
			</Button>
			<Button
				aria-label={`删除「${entry.name}」`}
				onClick={openDelete}
				size="sm"
				variant="ghost"
			>
				删除
			</Button>
			<VaultEntryDialog
				entry={entry}
				onClose={close}
				open={dialog === "edit"}
				projectId={projectId}
			/>
			<VaultDeleteDialog
				entry={entry}
				onClose={close}
				open={dialog === "delete"}
				projectId={projectId}
			/>
		</>
	);
}
