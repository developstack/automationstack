import { and, desc, eq, ilike, inArray, isNull } from "drizzle-orm";

import { db } from "../index";
import type {
	CasePriority,
	CaseStatus,
	CaseStep,
	CaseType,
} from "../schema/test-cases";
import { testCases } from "../schema/test-cases";
import { caseKeywordCondition, nameMatchFirst } from "./case-keyword-core";
import { containsPattern } from "./case-list-filter-core";

export const SEARCH_DEFAULT_LIMIT = 20;
export const SEARCH_MAX_LIMIT = 50;

export interface CaseSearchHit {
	caseType: CaseType;
	id: string;
	moduleId: string;
	name: string;
	priority: CasePriority;
	sourceRef: string | null;
	status: CaseStatus;
	updatedAt: Date;
}

export interface SearchTestCasesInput {
	keyword: string;
	limit?: number;
	projectId: string;
}

const HIT_COLUMNS = {
	caseType: testCases.caseType,
	id: testCases.id,
	moduleId: testCases.moduleId,
	name: testCases.name,
	priority: testCases.priority,
	sourceRef: testCases.sourceRef,
	status: testCases.status,
	updatedAt: testCases.updatedAt,
};

function searchLimit(limit: number | undefined): number {
	return Math.min(Math.max(limit ?? SEARCH_DEFAULT_LIMIT, 1), SEARCH_MAX_LIMIT);
}

/** 按名称查找用例。输入 @ 选择要关联的用例时使用。 */
export function searchCasesByName(
	input: SearchTestCasesInput
): Promise<CaseSearchHit[]> {
	return db
		.select(HIT_COLUMNS)
		.from(testCases)
		.where(
			and(
				eq(testCases.projectId, input.projectId),
				isNull(testCases.deletedAt),
				ilike(testCases.name, containsPattern(input.keyword))
			)
		)
		.orderBy(desc(testCases.updatedAt))
		.limit(searchLimit(input.limit));
}

export interface CaseTextSearchHit extends CaseSearchHit {
	preconditions: string | null;
	steps: CaseStep[];
}

/** 按名称和正文查找用例，名称匹配的在前。返回正文，用来找出匹配的位置。 */
export function searchTestCases(
	input: SearchTestCasesInput
): Promise<CaseTextSearchHit[]> {
	return db
		.select({
			...HIT_COLUMNS,
			preconditions: testCases.preconditions,
			steps: testCases.steps,
		})
		.from(testCases)
		.where(
			and(
				eq(testCases.projectId, input.projectId),
				isNull(testCases.deletedAt),
				caseKeywordCondition(input.keyword)
			)
		)
		.orderBy(...nameMatchFirst(input.keyword), desc(testCases.updatedAt))
		.limit(searchLimit(input.limit));
}

export interface CaseLinkTarget {
	id: string;
	name: string;
	priority: CasePriority;
	status: CaseStatus;
}

/** 用例链接指向的用例。已删除和其他项目中的用例不在结果中。 */
export function listCaseLinkTargets(
	projectId: string,
	caseIds: readonly string[]
): Promise<CaseLinkTarget[]> {
	return db
		.select({
			id: testCases.id,
			name: testCases.name,
			priority: testCases.priority,
			status: testCases.status,
		})
		.from(testCases)
		.where(
			and(
				eq(testCases.projectId, projectId),
				inArray(testCases.id, [...caseIds]),
				isNull(testCases.deletedAt)
			)
		);
}
