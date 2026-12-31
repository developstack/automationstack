import type { ProjectListItem } from "@automationstack/db/repositories/projects-repository";
import { Badge } from "@automationstack/ui/components/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardTitle,
} from "@automationstack/ui/components/card";
import { Link } from "@tanstack/react-router";

import { TruncatedText } from "@/components/interaction/truncated-text";
import { MemberAvatarArt } from "@/components/layout/member-avatar-art";
import { ProjectMark } from "@/components/layout/project-mark";
import { PROJECT_CARD_DESCRIPTION } from "@/components/projects/project-card-layout";
import { ProjectCardMenu } from "@/components/projects/project-card-menu";

const DATE_FORMAT = new Intl.DateTimeFormat("zh-CN", {
	day: "2-digit",
	month: "2-digit",
	year: "numeric",
});

const formatDate = (value: Date | string) =>
	DATE_FORMAT.format(new Date(value));

function ProjectStats({ project }: { project: ProjectListItem }) {
	return (
		<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-xs">
			<span>
				<span className="numeric text-foreground">{project.caseCount}</span>{" "}
				条用例
			</span>
			<span>
				<span className="numeric text-foreground">{project.memberCount}</span>{" "}
				名成员
			</span>
			<span className="ms-auto">
				更新于 <span className="numeric">{formatDate(project.updatedAt)}</span>
			</span>
		</div>
	);
}

/** 指派给当前用户、可以测试的用例数。点击打开指派给自己的测试任务。 */
function MyUntested({ project }: { project: ProjectListItem }) {
	if (project.myUntestedCount === 0) {
		return null;
	}
	return (
		<Badge
			className="relative z-10"
			render={
				<Link
					params={{ projectId: project.id }}
					search={{ runScope: "assigned" }}
					to="/projects/$projectId/test-runs"
				/>
			}
		>
			待我测试 {project.myUntestedCount} 条
		</Badge>
	);
}

/** 卡片底部：谁在什么时候创建了项目。 */
function ProjectCreator({ project }: { project: ProjectListItem }) {
	const { createdByAvatarId, createdByUsername } = project;
	return (
		<CardFooter className="mt-auto h-10 justify-between gap-3 border-t text-muted-foreground text-xs [.border-t]:pt-0">
			{createdByUsername === null ? (
				<span>创建人未知</span>
			) : (
				<span className="flex min-w-0 items-center gap-2">
					<span aria-hidden="true" className="flex size-5 shrink-0">
						<MemberAvatarArt
							avatarId={createdByAvatarId}
							name={createdByUsername}
						/>
					</span>
					<span className="sr-only">创建人</span>
					<span className="truncate text-foreground">{createdByUsername}</span>
				</span>
			)}
			<span className="shrink-0">
				创建于 <span className="numeric">{formatDate(project.createdAt)}</span>
			</span>
		</CardFooter>
	);
}

export interface ProjectCardProps {
	/** 当前用户能否编辑和删除项目。不能时不显示菜单。 */
	canManage: boolean;
	onDelete: (project: ProjectListItem) => void;
	onEdit: (project: ProjectListItem) => void;
	project: ProjectListItem;
}

/**
 * 点击卡片的任何位置都打开项目：链接的 ::after 覆盖整张卡片。
 * 项目名和菜单按钮在这一层之上，所以仍然可以显示 Tooltip 和打开菜单。
 */
export function ProjectCard({
	canManage,
	onDelete,
	onEdit,
	project,
}: ProjectCardProps) {
	return (
		<Card
			className="relative gap-3 pb-0 transition-colors hover:border-ring"
			size="sm"
		>
			<CardContent>
				<div className="flex min-w-0 items-center gap-3">
					<ProjectMark projectName={project.name} />
					<CardTitle className="min-w-0 flex-1">
						<Link
							className="block min-w-0 outline-none after:absolute after:inset-0 after:rounded-lg after:ring-ring after:ring-inset focus-visible:after:ring-2"
							params={{ projectId: project.id }}
							to="/projects/$projectId/overview"
						>
							<TruncatedText
								className="relative z-10 block"
								text={project.name}
							/>
						</Link>
					</CardTitle>
					<MyUntested project={project} />
					{canManage ? (
						<ProjectCardMenu
							onDelete={onDelete}
							onEdit={onEdit}
							project={project}
						/>
					) : null}
				</div>
				<CardDescription className={PROJECT_CARD_DESCRIPTION}>
					{project.description ?? "暂无描述"}
				</CardDescription>
				<ProjectStats project={project} />
			</CardContent>
			<ProjectCreator project={project} />
		</Card>
	);
}
