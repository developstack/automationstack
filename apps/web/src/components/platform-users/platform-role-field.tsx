import type { UserRole } from "@automationstack/db/schema/users";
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
	isUserRole,
	PLATFORM_ROLE_OPTIONS,
} from "@/components/platform-users/platform-user-meta";

interface PlatformRoleFieldProps {
	id: string;
	onChange: (role: UserRole) => void;
	value: UserRole;
}

export function PlatformRoleField({
	id,
	onChange,
	value,
}: PlatformRoleFieldProps) {
	const handleValueChange = useCallback(
		(next: string | null) => {
			if (isUserRole(next)) {
				onChange(next);
			}
		},
		[onChange]
	);

	return (
		<div className="flex flex-col gap-2">
			<Label htmlFor={id}>平台角色</Label>
			<Select
				items={PLATFORM_ROLE_OPTIONS}
				onValueChange={handleValueChange}
				value={value}
			>
				<SelectTrigger className="w-full" id={id}>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{PLATFORM_ROLE_OPTIONS.map((option) => (
						<SelectItem key={option.value} value={option.value}>
							{option.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}
