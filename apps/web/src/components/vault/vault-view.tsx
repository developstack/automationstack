import { Button } from "@automationstack/ui/components/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";
import { useCallback, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { WORKSPACE_VIEW_LABELS } from "@/components/layout/workspace-path";
import { VaultEntryDialog } from "@/components/vault/vault-entry-dialog";
import { VaultTable } from "@/components/vault/vault-table";
import { orpc } from "@/utils/orpc";

export const VAULT_MAIN = "flex min-h-0 flex-col gap-3 overflow-y-auto p-4";

/** 项目 Vault：项目成员共用的名称和值。 */
export function VaultView({ projectId }: { projectId: string }) {
	const { data: entries } = useSuspenseQuery(
		orpc.vault.list.queryOptions({ input: { projectId } })
	);
	const [adding, setAdding] = useState(false);
	const openAdd = useCallback(() => setAdding(true), []);
	const closeAdd = useCallback(() => setAdding(false), []);

	return (
		<PageTransition className={VAULT_MAIN} phase="ready">
			<PageHeader
				actions={
					<Button onClick={openAdd}>
						<PlusIcon aria-hidden="true" data-icon="inline-start" />
						新建条目
					</Button>
				}
				title={WORKSPACE_VIEW_LABELS.vault}
			/>
			<p className="text-muted-foreground text-xs">
				保存测试用的地址、账号和密钥，项目成员都可以使用。查看隐藏的值时，要输入自己的登录密码。
			</p>
			<VaultTable entries={entries} projectId={projectId} />
			<VaultEntryDialog
				entry={null}
				onClose={closeAdd}
				open={adding}
				projectId={projectId}
			/>
		</PageTransition>
	);
}
