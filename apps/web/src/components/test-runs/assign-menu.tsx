import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@automationstack/ui/components/dropdown-menu";
import { type ReactElement, useCallback } from "react";

import type { AssigneeOption } from "@/components/test-runs/run-assignee-options";
import { useAssigneeOptions } from "@/components/test-runs/use-assignee-options";

export type AssignHandler = (assigneeId: string | null) => void;

function AssigneeItem({
	onAssign,
	option,
}: {
	onAssign: AssignHandler;
	option: AssigneeOption;
}) {
	const handleClick = useCallback(
		() => onAssign(option.value),
		[onAssign, option.value]
	);
	return (
		<DropdownMenuItem onClick={handleClick}>{option.label}</DropdownMenuItem>
	);
}

export interface AssignMenuProps {
	/** 至少一条用例有指派人时才显示「取消指派」。 */
	canUnassign: boolean;
	/** 现在的指派人。不在菜单中显示。 */
	currentId: string | null;
	onAssign: AssignHandler;
	projectId: string;
	/** 打开菜单的按钮。 */
	trigger: ReactElement;
}

/** 选择指派人：自己在最前面，然后是其他项目成员。 */
export function AssignMenu({
	canUnassign,
	currentId,
	onAssign,
	projectId,
	trigger,
}: AssignMenuProps) {
	const { options } = useAssigneeOptions(projectId);
	const others = options.filter((option) => option.value !== currentId);
	const handleUnassign = useCallback(() => onAssign(null), [onAssign]);
	return (
		<DropdownMenu>
			<DropdownMenuTrigger render={trigger} />
			<DropdownMenuContent className="w-auto min-w-40">
				{others.map((option) => (
					<AssigneeItem
						key={option.value}
						onAssign={onAssign}
						option={option}
					/>
				))}
				{canUnassign && others.length > 0 ? <DropdownMenuSeparator /> : null}
				{canUnassign ? (
					<DropdownMenuItem onClick={handleUnassign}>取消指派</DropdownMenuItem>
				) : null}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
