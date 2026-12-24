import { VaultMaskedValue } from "@/components/vault/vault-masked-value";
import type { VaultEntryItem } from "@/components/vault/vault-meta";
import { VaultValueText } from "@/components/vault/vault-value-text";

/** 明文直接显示。隐藏的值显示圆点，输入登录密码后才显示。 */
export function VaultValueCell({
	entry,
	projectId,
}: {
	entry: VaultEntryItem;
	projectId: string;
}) {
	return (
		<div className="flex items-center gap-2">
			{entry.type === "masked" || entry.value === null ? (
				<VaultMaskedValue entry={entry} projectId={projectId} />
			) : (
				<VaultValueText name={entry.name} value={entry.value} />
			)}
		</div>
	);
}
