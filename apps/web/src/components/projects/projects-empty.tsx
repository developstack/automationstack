import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@automationstack/ui/components/empty";

interface ProjectsEmptyProps {
	canCreate: boolean;
	/** 有项目，但是没有符合关键词的项目。 */
	filtered: boolean;
}

function emptyText({ canCreate, filtered }: ProjectsEmptyProps) {
	if (filtered) {
		return {
			hint: "换一个项目名称、描述或创建人试试。",
			title: "没有符合条件的项目",
		};
	}
	return {
		hint: canCreate
			? "点击「新建项目」创建第一个项目。"
			: "你还没有加入任何项目，请联系管理员把你加入项目。",
		title: "还没有项目",
	};
}

export function ProjectsEmpty(props: ProjectsEmptyProps) {
	const { hint, title } = emptyText(props);
	return (
		<Empty>
			<EmptyHeader>
				<EmptyTitle>{title}</EmptyTitle>
				<EmptyDescription>{hint}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}
