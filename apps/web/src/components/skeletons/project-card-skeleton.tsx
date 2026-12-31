import {
	Card,
	CardContent,
	CardFooter,
} from "@automationstack/ui/components/card";
import { Skeleton } from "@automationstack/ui/components/skeleton";

/** 与 ProjectCard 的行高相同：标记和标题、描述两行、数量一行、底部的创建人。 */
export function ProjectCardSkeleton() {
	return (
		<Card className="gap-3 pb-0" size="sm">
			<CardContent>
				<div className="flex h-8 items-center gap-3">
					<Skeleton className="size-8 rounded-sm" />
					<Skeleton className="h-4 w-1/2" />
				</div>
				<div className="flex h-10 flex-col justify-around">
					<Skeleton className="h-3.5 w-full" />
					<Skeleton className="h-3.5 w-2/3" />
				</div>
				<div className="flex h-4 items-center justify-between">
					<Skeleton className="h-3 w-28" />
					<Skeleton className="h-3 w-24" />
				</div>
			</CardContent>
			<CardFooter className="h-10 justify-between border-t [.border-t]:pt-0">
				<Skeleton className="h-4 w-20" />
				<Skeleton className="h-3 w-24" />
			</CardFooter>
		</Card>
	);
}
