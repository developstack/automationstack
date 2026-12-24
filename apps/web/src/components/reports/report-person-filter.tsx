import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@automationstack/ui/components/select";
import { useCallback, useMemo } from "react";

import {
	ALL_PEOPLE,
	type PersonOption,
	personFilterOptions,
	type ReportPersonRole,
} from "@/components/reports/report-person-options";

interface ReportPersonFilterProps {
	onChange: (id: string | undefined) => void;
	people: readonly PersonOption[];
	personRole: ReportPersonRole;
	selected: string | undefined;
}

/** 按创建人、执行人或提交人筛选测试报告。 */
export function ReportPersonFilter({
	onChange,
	people,
	personRole,
	selected,
}: ReportPersonFilterProps) {
	const options = useMemo(
		() => personFilterOptions(personRole, people, selected),
		[people, personRole, selected]
	);
	const handleValueChange = useCallback(
		(next: string | null) =>
			onChange(next === null || next === ALL_PEOPLE ? undefined : next),
		[onChange]
	);

	return (
		<Select
			items={options}
			onValueChange={handleValueChange}
			value={selected ?? ALL_PEOPLE}
		>
			<SelectTrigger aria-label={`按${personRole}筛选测试报告`}>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{options.map((option) => (
					<SelectItem key={option.value} value={option.value}>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
