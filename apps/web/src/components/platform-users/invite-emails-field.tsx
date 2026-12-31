import { Label } from "@automationstack/ui/components/label";
import { Textarea } from "@automationstack/ui/components/textarea";
import { cn } from "@automationstack/ui/lib/utils";
import { type ChangeEvent, useCallback } from "react";

const FIELD_ID = "invite-user-emails";
const MESSAGE_ID = `${FIELD_ID}-message`;
const HINT = "多个邮箱用换行、逗号或空格分隔。邀请链接 7 天内有效";

interface InviteEmailsFieldProps {
	count: number;
	disabled: boolean;
	error: string | null;
	onChange: (value: string) => void;
	value: string;
}

export function InviteEmailsField({
	count,
	disabled,
	error,
	onChange,
	value,
}: InviteEmailsFieldProps) {
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value),
		[onChange]
	);
	return (
		<div className="flex flex-col gap-2">
			<div className="flex items-baseline justify-between gap-2">
				<Label htmlFor={FIELD_ID}>邮箱</Label>
				{count > 1 ? (
					<span className="text-muted-foreground text-xs tabular-nums">
						{count} 个邮箱
					</span>
				) : null}
			</div>
			<Textarea
				aria-describedby={MESSAGE_ID}
				aria-invalid={error !== null}
				autoComplete="off"
				disabled={disabled}
				id={FIELD_ID}
				inputMode="email"
				onChange={handleChange}
				placeholder={"alice@example.com\nbob@example.com"}
				required={true}
				spellCheck={false}
				value={value}
			/>
			<p
				className={cn(
					"break-words text-xs",
					error === null ? "text-muted-foreground" : "text-destructive"
				)}
				id={MESSAGE_ID}
			>
				{error ?? HINT}
			</p>
		</div>
	);
}
