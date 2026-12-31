import type { ProjectListItem } from "@automationstack/db/repositories/projects-repository";
import { Button } from "@automationstack/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@automationstack/ui/components/dropdown-menu";
import { MoreHorizontalIcon } from "lucide-react";
import { useCallback } from "react";

interface ProjectCardMenuProps {
	onDelete: (project: ProjectListItem) => void;
	onEdit: (project: ProjectListItem) => void;
	project: ProjectListItem;
}

export function ProjectCardMenu({
	onDelete,
	onEdit,
	project,
}: ProjectCardMenuProps) {
	const handleEdit = useCallback(() => onEdit(project), [onEdit, project]);
	const handleDelete = useCallback(
		() => onDelete(project),
		[onDelete, project]
	);
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button
						aria-label={`项目「${project.name}」操作`}
						className="relative z-10 text-muted-foreground"
						size="icon-xs"
						variant="ghost"
					>
						<MoreHorizontalIcon />
					</Button>
				}
			/>
			<DropdownMenuContent align="end">
				<DropdownMenuItem onClick={handleEdit}>编辑</DropdownMenuItem>
				<DropdownMenuItem onClick={handleDelete} variant="destructive">
					删除
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
