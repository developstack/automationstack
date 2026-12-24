import { buildCaseLinkRef } from "@automationstack/api/lib/case-link-ref";
import type {
	CasePriority,
	CaseStatus,
} from "@automationstack/db/schema/test-cases";
import {
	autocompletion,
	type Completion,
	type CompletionContext,
	type CompletionResult,
	startCompletion,
} from "@codemirror/autocomplete";
import { EditorState, type Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

import { STATUS_LABELS } from "@/components/cases/case-meta";

export interface CaseLinkOption {
	id: string;
	name: string;
	priority: CasePriority;
	status: CaseStatus;
}

export type SearchCaseLinks = (keyword: string) => Promise<CaseLinkOption[]>;

/** @ 前面是字母或数字时是邮箱地址，不搜索用例。中文后面可以直接输入 @。 */
const TRIGGER = /(?:^|[^\w.+-])@([^\s@[\]()]*)$/;
const EMAIL_CHAR = /[\w.+-]$/;

/** 光标前正在输入的 @关键字。没有时返回 null。 */
export function caseLinkKeyword(textBefore: string): string | null {
	return TRIGGER.exec(textBefore)?.[1] ?? null;
}

function toCompletion(option: CaseLinkOption): Completion {
	return {
		apply: (view, _completion, from, to) => {
			const insert = `${buildCaseLinkRef({ caseId: option.id, label: option.name })} `;
			view.dispatch({
				changes: { from, insert, to },
				selection: { anchor: from + insert.length },
				userEvent: "input.complete",
			});
		},
		detail: `${STATUS_LABELS[option.status]} · ${option.priority}`,
		label: option.name,
	};
}

export function caseLinkSource(search: SearchCaseLinks) {
	return async (
		context: CompletionContext
	): Promise<CompletionResult | null> => {
		const line = context.state.doc.lineAt(context.pos);
		const keyword = caseLinkKeyword(
			line.text.slice(0, context.pos - line.from)
		);
		if (keyword === null) {
			return null;
		}
		try {
			const options = await search(keyword);
			return {
				// 服务端已经按名称搜索，编辑器不再筛选
				filter: false,
				from: context.pos - keyword.length - 1,
				options: options.map(toCompletion),
			};
		} catch {
			// 搜索失败时不显示列表，用户可以继续输入文字
			return null;
		}
	};
}

/** 输入 @ 后显示用例列表，选择后写入用例链接。 */
export function caseLinkCompletion(search: SearchCaseLinks): Extension {
	return [
		autocompletion({ icons: false, override: [caseLinkSource(search)] }),
		EditorState.phrases.of({ Completions: "可以关联的用例" }),
	];
}

/** 工具栏的「关联用例」：在光标处写入 @，并打开用例列表。 */
export function startCaseLink(view: EditorView): void {
	const { from, to } = view.state.selection.main;
	const before = view.state.doc.sliceString(Math.max(from - 1, 0), from);
	const insert = EMAIL_CHAR.test(before) ? " @" : "@";
	view.dispatch({
		changes: { from, insert, to },
		selection: { anchor: from + insert.length },
		userEvent: "input.type",
	});
	view.focus();
	startCompletion(view);
}
