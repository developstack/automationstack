import { Label } from "@automationstack/ui/components/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@automationstack/ui/components/select";
import { useCallback, useId } from "react";

import {
	VAULT_TYPE_HINTS,
	VAULT_TYPE_LABELS,
	type VaultEntryType,
} from "@/components/vault/vault-meta";

const TYPE_OPTIONS = (["plain", "masked"] as const).map((value) => ({
	label: VAULT_TYPE_LABELS[value],
	value,
}));

export function VaultTypeField({
	onChange,
	value,
}: {
	onChange: (type: VaultEntryType) => void;
	value: VaultEntryType;
}) {
	const id = useId();
	const handleValueChange = useCallback(
		(next: VaultEntryType | null) => {
			if (next !== null) {
				onChange(next);
			}
		},
		[onChange]
	);
	return (
		<div className="flex flex-col gap-2">
			<Label htmlFor={id}>类型</Label>
			<Select
				items={TYPE_OPTIONS}
				onValueChange={handleValueChange}
				value={value}
			>
				<SelectTrigger id={id}>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{TYPE_OPTIONS.map((option) => (
						<SelectItem key={option.value} value={option.value}>
							{option.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			<p className="text-muted-foreground text-xs">{VAULT_TYPE_HINTS[value]}</p>
		</div>
	);
}
