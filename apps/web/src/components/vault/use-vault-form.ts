import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useCallback, useMemo, useState } from "react";

import {
	initialVaultValues,
	toVaultInput,
	type VaultEntryItem,
	type VaultFormValues,
	validateVaultForm,
} from "@/components/vault/vault-meta";
import { orpc } from "@/utils/orpc";

interface VaultFormOptions {
	/** 为 null 时新建条目。 */
	entry: VaultEntryItem | null;
	onSaved: () => void;
	projectId: string;
}

function useSaveVaultEntry(onSaved: () => void) {
	const queryClient = useQueryClient();
	const options = {
		// gcTime 为 0：保存后，值不留在 mutation 缓存中。
		gcTime: 0,
		meta: { suppressErrorToast: true },
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: orpc.vault.list.key() });
			onSaved();
		},
	};
	const create = useMutation(orpc.vault.create.mutationOptions(options));
	const update = useMutation(orpc.vault.update.mutationOptions(options));
	return {
		create: create.mutate,
		error: create.error?.message ?? update.error?.message ?? null,
		pending: create.isPending || update.isPending,
		update: update.mutate,
	};
}

export function useVaultForm({ entry, onSaved, projectId }: VaultFormOptions) {
	const { create, error, pending, update } = useSaveVaultEntry(onSaved);
	const [values, setValues] = useState(() => initialVaultValues(entry));
	const [submitted, setSubmitted] = useState(false);
	const errors = validateVaultForm(values, entry);

	const patch = useCallback(
		(next: Partial<VaultFormValues>) =>
			setValues((current) => ({ ...current, ...next })),
		[]
	);
	const handleSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			setSubmitted(true);
			const invalid = Object.values(validateVaultForm(values, entry)).some(
				(message) => message !== null
			);
			if (invalid || pending) {
				return;
			}
			const input = { ...toVaultInput(values), projectId };
			if (entry === null) {
				create({ ...input, value: values.value });
				return;
			}
			update({ ...input, id: entry.id, value: values.value || undefined });
		},
		[create, entry, pending, projectId, update, values]
	);

	return {
		errors: submitted ? errors : { description: null, name: null, value: null },
		handleSubmit,
		patch,
		pending,
		saveError: error,
		values,
	};
}

/** 每个字段的修改函数。 */
export function useVaultFieldSetters(
	patch: (next: Partial<VaultFormValues>) => void
) {
	return useMemo(
		() => ({
			setDescription: (description: string) => patch({ description }),
			setName: (name: string) => patch({ name }),
			setType: (type: VaultFormValues["type"]) => patch({ type }),
			setValue: (value: string) => patch({ value }),
		}),
		[patch]
	);
}
