import { Badge } from "@automationstack/ui/components/badge";
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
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
import { KeyRoundIcon } from "lucide-react";

import { formatDateTime } from "@/components/cases/case-meta";
import {
	VAULT_TYPE_LABELS,
	type VaultEntryItem,
} from "@/components/vault/vault-meta";
import { VaultRowActions } from "@/components/vault/vault-row-actions";
import { VaultValueCell } from "@/components/vault/vault-value-cell";

interface VaultRowProps {
	entry: VaultEntryItem;
	projectId: string;
}

function VaultRow({ entry, projectId }: VaultRowProps) {
	return (
		<TableRow>
			<TableCell className="font-medium">{entry.name}</TableCell>
			<TableCell>
				<Badge variant={entry.type === "masked" ? "secondary" : "outline"}>
					{VAULT_TYPE_LABELS[entry.type]}
				</Badge>
			</TableCell>
			<TableCell>
				{/* 条目修改后重新挂载，不再显示修改前查看过的值。 */}
				<VaultValueCell
					entry={entry}
					key={entry.updatedAt.getTime()}
					projectId={projectId}
				/>
			</TableCell>
			<TableCell className="text-muted-foreground">
				{entry.description ?? "—"}
			</TableCell>
			<TableCell className="text-muted-foreground tabular-nums">
				{entry.updatedByName ?? "—"} · {formatDateTime(entry.updatedAt)}
			</TableCell>
			<TableCell className="text-right">
				<VaultRowActions entry={entry} projectId={projectId} />
			</TableCell>
		</TableRow>
	);
}

function VaultEmpty() {
	return (
		<Empty>
			<EmptyHeader>
				<EmptyMedia variant="icon">
					<KeyRoundIcon aria-hidden="true" />
				</EmptyMedia>
				<EmptyTitle>Vault 中还没有条目</EmptyTitle>
				<EmptyDescription>
					点击右上角「新建条目」，保存测试环境的地址、账号或密钥。
				</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}

export function VaultTable({
	entries,
	projectId,
}: {
	entries: VaultEntryItem[];
	projectId: string;
}) {
	if (entries.length === 0) {
		return <VaultEmpty />;
	}
	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>名称</TableHead>
					<TableHead className="w-20">类型</TableHead>
					<TableHead>值</TableHead>
					<TableHead>说明</TableHead>
					<TableHead className="w-40">最后修改</TableHead>
					<TableHead className="w-28">
						<span className="sr-only">操作</span>
					</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{entries.map((entry) => (
					<VaultRow entry={entry} key={entry.id} projectId={projectId} />
				))}
			</TableBody>
		</Table>
	);
}
