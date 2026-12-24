import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@automationstack/ui/components/select";
import { useCallback } from "react";

import {
	REPORT_SCOPE_LABELS,
	REPORT_SCOPE_VALUES,
	type ReportScope,
} from "@/components/reports/reports-search";

const SCOPE_OPTIONS = REPORT_SCOPE_VALUES.map((value) => ({
	label: REPORT_SCOPE_LABELS[value],
	value,
}));

interface ReportScopeFilterProps {
	onChange: (scope: ReportScope) => void;
	scope: ReportScope;
}

export function ReportScopeFilter({ onChange, scope }: ReportScopeFilterProps) {
	const handleValueChange = useCallback(
		(next: ReportScope | null) => {
			if (next !== null) {
				onChange(next);
			}
		},
		[onChange]
	);

	return (
		<Select
			items={SCOPE_OPTIONS}
			onValueChange={handleValueChange}
			value={scope}
		>
			<SelectTrigger aria-label="按范围筛选测试报告">
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{SCOPE_OPTIONS.map((option) => (
					<SelectItem key={option.value} value={option.value}>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
