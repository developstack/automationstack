import { Label } from "@automationstack/ui/components/label";
import { Textarea } from "@automationstack/ui/components/textarea";
import { type ChangeEvent, useCallback, useId } from "react";

import { FieldError } from "@/components/interaction/field-error";

interface VaultValueFieldProps {
	error: string | null;
	onChange: (value: string) => void;
	placeholder: string;
	value: string;
}

export function VaultValueField({
	error,
	onChange,
	placeholder,
	value,
}: VaultValueFieldProps) {
	const id = useId();
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value),
		[onChange]
	);
	return (
		<div className="flex flex-col gap-2">
			<Label htmlFor={id}>值</Label>
			<Textarea
				aria-describedby={error === null ? undefined : `${id}-error`}
				aria-invalid={error !== null}
				autoComplete="off"
				className="break-all font-mono"
				id={id}
				onChange={handleChange}
				placeholder={placeholder}
				spellCheck={false}
				value={value}
			/>
			<FieldError id={`${id}-error`} message={error} />
		</div>
	);
}
