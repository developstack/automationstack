import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@automationstack/ui/components/select";

import type { AssigneeFilter } from "@/components/test-runs/run-execution-meta";
import { useAssigneeOptions } from "@/components/test-runs/use-assignee-options";

const FIXED_OPTIONS: readonly { label: string; value: AssigneeFilter }[] = [
	{ label: "全部人", value: "all" },
	{ label: "指派给我", value: "mine" },
	{ label: "未指派", value: "unassigned" },
];

/** 按指派人筛选：固定的三项，然后是其他项目成员。 */
export function AssigneeFilterSelect({
	onValueChange,
	projectId,
	value,
}: {
	onValueChange: (next: string | null) => void;
	projectId: string;
	value: AssigneeFilter;
}) {
	const { options, selfId } = useAssigneeOptions(projectId);
	const items = [
		...FIXED_OPTIONS,
		...options.filter((option) => option.value !== selfId),
	];
	return (
		<Select items={items} onValueChange={onValueChange} value={value}>
			<SelectTrigger aria-label="按指派人筛选" size="sm">
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{items.map((option) => (
					<SelectItem key={option.value} value={option.value}>
						{option.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
