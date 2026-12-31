import type { ProjectListItem } from "@automationstack/db/repositories/projects-repository";

import {
	ProjectCard,
	type ProjectCardProps,
} from "@/components/projects/project-card";
import {
	PROJECT_CARD_GRID,
	PROJECT_CARD_GRID_CONTAINER,
} from "@/components/projects/project-card-layout";

interface ProjectCardsProps extends Omit<ProjectCardProps, "project"> {
	projects: ProjectListItem[];
}

export function ProjectCards({ projects, ...actions }: ProjectCardsProps) {
	return (
		<div className={PROJECT_CARD_GRID_CONTAINER}>
			<div className={PROJECT_CARD_GRID}>
				{projects.map((project) => (
					<ProjectCard key={project.id} project={project} {...actions} />
				))}
			</div>
		</div>
	);
}
