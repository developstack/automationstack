export interface TestRunDraft {
	/** 没有值时指派给当前用户。 */
	assigneeId?: string;
	caseIds: string[];
	description: string;
	name: string;
}

function testRunDraftFingerprint(draft: TestRunDraft): string {
	return JSON.stringify([
		draft.assigneeId ?? null,
		[...draft.caseIds].sort(),
		draft.description,
		draft.name,
	]);
}

export function isTestRunDraftDirty(
	draft: TestRunDraft,
	baseline: TestRunDraft
): boolean {
	return testRunDraftFingerprint(draft) !== testRunDraftFingerprint(baseline);
}
