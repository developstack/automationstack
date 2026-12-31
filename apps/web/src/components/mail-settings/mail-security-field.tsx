import { Label } from "@automationstack/ui/components/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@automationstack/ui/components/select";
import { useCallback } from "react";

import {
	isMailSecurity,
	type MailSecurityValue,
	SECURITY_OPTIONS,
} from "@/components/mail-settings/mail-settings-form-values";

const FIELD_ID = "mail-security";

export function MailSecurityField({
	onChange,
	pending,
	value,
}: {
	onChange: (security: MailSecurityValue) => void;
	pending: boolean;
	value: MailSecurityValue;
}) {
	const handleValueChange = useCallback(
		(next: string | null) => {
			if (isMailSecurity(next)) {
				onChange(next);
			}
		},
		[onChange]
	);
	return (
		<div className="flex flex-col gap-2">
			<Label htmlFor={FIELD_ID}>加密方式</Label>
			<Select
				disabled={pending}
				items={SECURITY_OPTIONS}
				onValueChange={handleValueChange}
				value={value}
			>
				<SelectTrigger className="w-full" id={FIELD_ID}>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{SECURITY_OPTIONS.map((option) => (
						<SelectItem key={option.value} value={option.value}>
							{option.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}
