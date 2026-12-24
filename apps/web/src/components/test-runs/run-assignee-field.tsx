import { Label } from "@automationstack/ui/components/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@automationstack/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";

import { useSession } from "@/components/auth/use-session";
import {
	type AssigneeOption,
	buildAssigneeOptions,
} from "@/components/test-runs/run-assignee-options";
import { orpc } from "@/utils/orpc";

const ASSIGNEE_FIELD_ID = "test-run-assignee";

interface RunAssigneeFieldProps {
	/** 选当前用户时是 undefined：服务端默认指派给创建者。 */
	onChange: (assigneeId: string | undefined) => void;
	projectId: string;
	value: string | undefined;
}

function useAssigneeOptions(projectId: string) {
	const { user } = useSession();
	const membersQuery = useQuery(
		orpc.projectMembers.list.queryOptions({ input: { projectId } })
	);
	const options: AssigneeOption[] =
		user === null || user === undefined
			? []
			: buildAssigneeOptions(user, membersQuery.data ?? []);
	return { options, selfId: user?.id };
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
		<div className="flex flex-col gap-2">
			<Label htmlFor={ASSIGNEE_FIELD_ID}>指派给</Label>
			<Select
				items={options}
				onValueChange={handleValueChange}
				value={value ?? selfId ?? null}
			>
				<SelectTrigger className="w-full" id={ASSIGNEE_FIELD_ID}>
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
		</div>
	);
}
