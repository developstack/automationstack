import { Label } from "@automationstack/ui/components/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@automationstack/ui/components/select";
import { useCallback } from "react";

import type { AssigneeOption } from "@/components/test-runs/run-assignee-options";
import { useAssigneeOptions } from "@/components/test-runs/use-assignee-options";

const ASSIGNEE_FIELD_ID = "test-run-assignee";

interface AssigneeSelectProps {
	onChange: (assigneeId: string | null) => void;
	options: readonly AssigneeOption[];
	/** 为 null 时还没有选择。 */
	value: string | null;
}

/** 选择一个指派人，带标签。 */
export function AssigneeSelect({
	onChange,
	options,
	value,
}: AssigneeSelectProps) {
	return (
		<div className="flex flex-col gap-2">
			<Label htmlFor={ASSIGNEE_FIELD_ID}>指派给</Label>
			<Select items={options} onValueChange={onChange} value={value}>
				<SelectTrigger className="w-full" id={ASSIGNEE_FIELD_ID}>
					<SelectValue placeholder="选择项目成员" />
				</SelectTrigger>
				<SelectContent>
					{options.map((option) => (
						<SelectItem key={option.value} value={option.value}>
							{option.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}

interface RunAssigneeFieldProps {
	/** 选当前用户时是 undefined：服务端默认指派给创建者。 */
	onChange: (assigneeId: string | undefined) => void;
	projectId: string;
	value: string | undefined;
}

/** 新建测试任务时选择指派人：项目成员，默认是当前用户。 */
export function RunAssigneeField({
	onChange,
	projectId,
	value,
}: RunAssigneeFieldProps) {
	const { options, selfId } = useAssigneeOptions(projectId);
	const handleValueChange = useCallback(
		(next: string | null) =>
			onChange(next === null || next === selfId ? undefined : next),
		[onChange, selfId]
	);

	return (
		<AssigneeSelect
			onChange={handleValueChange}
			options={options}
			value={value ?? selfId ?? null}
		/>
	);
}
