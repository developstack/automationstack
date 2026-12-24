/**
 * 用例正文中指向另一条用例的链接：[@用例名称](case:用例 id)。
 * 链接用 id 找到用例。方括号中的名称是写入时的名称，页面显示用例现在的名称。
 */
const CASE_LINK_SCHEME = "case:";

const CASE_LINK_PATTERN =
	/\[@?([^\]\n]*)\]\(case:([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\)/g;

/** 会破坏 markdown 链接的字符，换成外形相近的全角字符。 */
const UNSAFE_LABEL_CHARS: ReadonlyMap<string, string> = new Map(
	Object.entries({
		"[": "［",
		"]": "］",
		"\\": "＼",
		"\n": " ",
		"`": "'",
		"<": "＜",
	})
);

const UNSAFE_LABEL_PATTERN = /[`[\\\]\n<]/g;

export interface CaseLinkRef {
	caseId: string;
	/** 写入链接时的用例名称，不带 @。 */
	label: string;
}

export function buildCaseLinkRef({ caseId, label }: CaseLinkRef): string {
	const safe = label.replace(
		UNSAFE_LABEL_PATTERN,
		(char) => UNSAFE_LABEL_CHARS.get(char) ?? char
	);
	return `[@${safe}](${CASE_LINK_SCHEME}${caseId})`;
}

/** 整段文字是一个用例链接时返回它，否则返回 null。 */
export function parseCaseLinkRef(text: string): CaseLinkRef | null {
	for (const [whole, label, caseId] of text.matchAll(CASE_LINK_PATTERN)) {
		if (whole === text && label !== undefined && caseId !== undefined) {
			return { caseId, label };
		}
	}
	return null;
}

/** 文字中链接的用例 id，不重复。 */
export function extractCaseLinkIds(text: string): string[] {
	const ids = new Set<string>();
	for (const [, , caseId] of text.matchAll(CASE_LINK_PATTERN)) {
		if (caseId !== undefined) {
			ids.add(caseId);
		}
	}
	return [...ids];
}

/** 不能显示链接的位置（例如脑图的节点）只显示「@用例名称」。 */
export function caseLinksToText(text: string): string {
	return text.replace(CASE_LINK_PATTERN, "@$1");
}
