import { and, asc, eq, inArray, isNull } from "drizzle-orm";

import { db } from "../index";
import { projectMembers } from "../schema/project-members";
import { type Project, projects } from "../schema/projects";
import { testCases } from "../schema/test-cases";
import { testRunCases, testRuns } from "../schema/test-runs";
import { users } from "../schema/users";
import type { DbTransaction } from "./repository-types";

/** 项目列表中的一项：项目本身，加上创建人的用户名、用例数和成员数。 */
export interface ProjectListItem extends Project {
	caseCount: number;
	createdByAvatarId: string | null;
	createdByUsername: string | null;
	memberCount: number;
	/** 指派给当前用户、现在可以测试但还没有结论的用例数。 */
	myUntestedCount: number;
}

export interface CreateProjectInput {
	createdBy?: string | null;
	description?: string | null;
	name: string;
}

export interface UpdateProjectInput {
	description?: string | null;
	name?: string;
}

/** 指派给用户、还没有结论的用例数。只计算评审完成、没有提交的测试任务。 */
function untestedCountOf(viewerId: string) {
	return db.$count(
		testRunCases,
		and(
			eq(testRunCases.assigneeId, viewerId),
			eq(testRunCases.result, "untested"),
			inArray(
				testRunCases.runId,
				db
					.select({ id: testRuns.id })
					.from(testRuns)
					.where(
						and(
							eq(testRuns.projectId, projects.id),
							inArray(testRuns.status, ["ready", "in_progress"])
						)
					)
			)
		)
	);
}

/** 项目列表的查询。用例数不含已删除的用例。调用方可以再加条件。 */
export function projectListQuery(viewerId: string) {
	return db
		.select({
			caseCount: db.$count(
				testCases,
				and(eq(testCases.projectId, projects.id), isNull(testCases.deletedAt))
			),
			createdAt: projects.createdAt,
			createdBy: projects.createdBy,
			createdByAvatarId: users.avatarId,
			createdByUsername: users.username,
			description: projects.description,
			id: projects.id,
			memberCount: db.$count(
				projectMembers,
				eq(projectMembers.projectId, projects.id)
			),
			myUntestedCount: untestedCountOf(viewerId),
			name: projects.name,
			updatedAt: projects.updatedAt,
		})
		.from(projects)
		.leftJoin(users, eq(users.id, projects.createdBy))
		.orderBy(asc(projects.createdAt))
		.$dynamic();
}

export function listProjects(viewerId: string): Promise<ProjectListItem[]> {
	return projectListQuery(viewerId);
}

export async function getProjectById(id: string): Promise<Project | null> {
	const [row] = await db
		.select()
		.from(projects)
		.where(eq(projects.id, id))
		.limit(1);
	return row ?? null;
}

export async function getProjectByName(name: string): Promise<Project | null> {
	const [row] = await db
		.select()
		.from(projects)
		.where(eq(projects.name, name))
		.orderBy(asc(projects.createdAt))
		.limit(1);
	return row ?? null;
}

export async function createProjectInTx(
	tx: DbTransaction,
	input: CreateProjectInput
): Promise<Project> {
	const [row] = await tx
		.insert(projects)
		.values({
			createdBy: input.createdBy ?? null,
			description: input.description ?? null,
			name: input.name,
		})
		.returning();
	if (!row) {
		throw new Error("createProjectInTx: insert returned no row");
	}
	return row;
}

export function createProject(input: CreateProjectInput): Promise<Project> {
	return db.transaction((tx) => createProjectInTx(tx, input));
}

export async function updateProject(
	id: string,
	patch: UpdateProjectInput
): Promise<Project | null> {
	const set: UpdateProjectInput = {};
	if (patch.name !== undefined) {
		set.name = patch.name;
	}
	if (patch.description !== undefined) {
		set.description = patch.description;
	}
	if (Object.keys(set).length === 0) {
		return getProjectById(id);
	}
	const [row] = await db
		.update(projects)
		.set(set)
		.where(eq(projects.id, id))
		.returning();
	return row ?? null;
}

export function removeProject(id: string): Promise<boolean> {
	return db.transaction(async (tx) => {
		await tx.delete(testRuns).where(eq(testRuns.projectId, id));
		const rows = await tx
			.delete(projects)
			.where(eq(projects.id, id))
			.returning({ id: projects.id });
		return rows.length > 0;
	});
}

export async function projectExists(id: string): Promise<boolean> {
	const [row] = await db
		.select({ id: projects.id })
		.from(projects)
		.where(eq(projects.id, id))
		.limit(1);
	return row !== undefined;
}
