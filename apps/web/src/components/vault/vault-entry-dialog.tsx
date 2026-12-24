import { Button } from "@automationstack/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@automationstack/ui/components/dialog";
import { useId } from "react";

import { FieldError } from "@/components/interaction/field-error";
import { SettingsTextField } from "@/components/settings/settings-text-field";
import { useCloseOnDismiss } from "@/components/use-close-on-dismiss";
import {
	useVaultFieldSetters,
	useVaultForm,
} from "@/components/vault/use-vault-form";
import {
	canKeepValue,
	type VaultEntryItem,
} from "@/components/vault/vault-meta";
import { VaultTypeField } from "@/components/vault/vault-type-field";
import { VaultValueField } from "@/components/vault/vault-value-field";

interface VaultEntryDialogProps {
	/** 为 null 时新建条目。 */
	entry: VaultEntryItem | null;
	onClose: () => void;
	open: boolean;
	projectId: string;
}

function FormFooter({
	onCancel,
	pending,
}: {
	onCancel: () => void;
	pending: boolean;
}) {
	return (
		<DialogFooter>
			<Button onClick={onCancel} type="button" variant="outline">
				取消
			</Button>
			<Button pending={pending} type="submit">
				保存
			</Button>
		</DialogFooter>
	);
}

function VaultEntryForm({
	entry,
	onClose,
	projectId,
}: Omit<VaultEntryDialogProps, "open">) {
	const form = useVaultForm({ entry, onSaved: onClose, projectId });
	const { errors, patch, pending, values } = form;
	const id = useId();
	const { setDescription, setName, setType, setValue } =
		useVaultFieldSetters(patch);

	return (
		<form
			className="flex flex-col gap-4"
			noValidate={true}
			onSubmit={form.handleSubmit}
		>
			<SettingsTextField
				error={errors.name}
				id={`${id}-name`}
				label="名称"
				onValueChange={setName}
				pending={pending}
				placeholder="STAGING_API_KEY"
				type="text"
				value={values.name}
			/>
			<VaultTypeField onChange={setType} value={values.type} />
			<VaultValueField
				error={errors.value}
				onChange={setValue}
				placeholder={canKeepValue(entry, values.type) ? "留空表示不修改" : ""}
				value={values.value}
			/>
			<SettingsTextField
				error={errors.description}
				id={`${id}-description`}
				label="说明（可选）"
				onValueChange={setDescription}
				pending={pending}
				placeholder=""
				type="text"
				value={values.description}
			/>
			<FieldError id={`${id}-save-error`} message={form.saveError} />
			<FormFooter onCancel={onClose} pending={pending} />
		</form>
	);
}

/** 新建或编辑一个 Vault 条目。编辑隐藏的条目时，不显示原来的值。 */
export function VaultEntryDialog({ open, ...props }: VaultEntryDialogProps) {
	const handleOpenChange = useCloseOnDismiss(props.onClose);
	return (
		<Dialog onOpenChange={handleOpenChange} open={open}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>
						{props.entry === null ? "新建条目" : `编辑「${props.entry.name}」`}
					</DialogTitle>
					<DialogDescription>项目成员都可以使用这个条目。</DialogDescription>
				</DialogHeader>
				{open ? <VaultEntryForm {...props} /> : null}
			</DialogContent>
		</Dialog>
	);
}
