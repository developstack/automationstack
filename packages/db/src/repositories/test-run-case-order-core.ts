/**
 * 按新的相对顺序排列一部分用例。这些用例只交换它们自己占用的位置，其他用例的位置不变。
 * 不在 currentIds 中的 id 被忽略，所以其他人同时追加或移出用例时，结果仍然正确。
 * 服务端保存和前端显示使用同一个函数。
 */
export function applyRunCaseOrder(
	currentIds: readonly string[],
	orderedIds: readonly string[]
): string[] {
	const existing = new Set(currentIds);
	const moving = [...new Set(orderedIds)].filter((id) => existing.has(id));
	const movingSet = new Set(moving);
	let next = 0;
	return currentIds.map((id) => {
		if (!movingSet.has(id)) {
			return id;
		}
		const replacement = moving[next] ?? id;
		next += 1;
		return replacement;
	});
}
