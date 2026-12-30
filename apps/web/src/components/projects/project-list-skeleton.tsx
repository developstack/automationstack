import { Skeleton } from "@automationstack/ui/components/skeleton";

import {
	PROJECT_CARD_GRID,
	PROJECT_CARD_GRID_CONTAINER,
	PROJECT_TOOLBAR,
} from "@/components/projects/project-card-layout";
import { ProjectCardSkeleton } from "@/components/skeletons/project-card-skeleton";

const SKELETON_CARD_KEYS = ["c1", "c2", "c3"] as const;

export function ProjectListSkeleton() {
	return (
		<output
			aria-busy="true"
			aria-label="项目列表加载中"
			className="flex flex-col gap-4"
		>
			<div className={PROJECT_TOOLBAR}>
				<Skeleton className="h-8 w-64" />
				<Skeleton className="h-8 w-24" />
			</div>
			<div className={PROJECT_CARD_GRID_CONTAINER}>
				<div className={PROJECT_CARD_GRID}>
					{SKELETON_CARD_KEYS.map((key) => (
						<ProjectCardSkeleton key={key} />
					))}
				</div>
			</div>
		</output>
	);
}
