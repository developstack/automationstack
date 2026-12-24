import type { AppRouterClient } from "@automationstack/api/routers/index";
import { MAX_CASE_LINK_TARGETS } from "@automationstack/api/schemas/case-link";
import { useQuery } from "@tanstack/react-query";
import { createContext, type ReactNode, useContext, useMemo } from "react";

import { orpc } from "@/utils/orpc";

export type CaseLinkTarget = Awaited<
	ReturnType<AppRouterClient["cases"]["linkTargets"]>
>[number];

export interface CaseLinkScope {
	/** 在新标签页中打开。编辑用例或执行测试任务时使用，没有保存的内容不丢失。 */
	newTab: boolean;
	projectId: string;
}

const ScopeContext = createContext<CaseLinkScope | null>(null);

/** 链接的用例，按 id。还没有读取到时为 null。 */
const TargetsContext = createContext<ReadonlyMap<
	string,
	CaseLinkTarget
> | null>(null);

/** 当前的项目和打开链接的方式。不在项目中时为 null：不能关联用例，链接只显示文字。 */
export function useCaseLinkScope(): CaseLinkScope | null {
	return useContext(ScopeContext);
}

export function useCaseLinkTargets() {
	return useContext(TargetsContext);
}

export function CaseLinkScopeProvider({
	children,
	newTab,
	projectId,
}: CaseLinkScope & { children: ReactNode }) {
	const value = useMemo(() => ({ newTab, projectId }), [newTab, projectId]);
	return <ScopeContext value={value}>{children}</ScopeContext>;
}

/** 这部分内容中的用例链接在新标签页中打开。 */
export function CaseLinksInNewTab({ children }: { children: ReactNode }) {
	const scope = useCaseLinkScope();
	return scope === null ? (
		children
	) : (
		<CaseLinkScopeProvider newTab={true} projectId={scope.projectId}>
			{children}
		</CaseLinkScopeProvider>
	);
}

/** 用一次查询读取一段正文中全部链接的用例。 */
export function CaseLinkTargets({
	caseIds,
	children,
	projectId,
}: {
	caseIds: readonly string[];
	children: ReactNode;
	projectId: string;
}) {
	const query = useQuery(
		orpc.cases.linkTargets.queryOptions({
			input: { caseIds: caseIds.slice(0, MAX_CASE_LINK_TARGETS), projectId },
		})
	);
	const { data } = query;
	const targets = useMemo(
		() =>
			data === undefined
				? null
				: new Map(data.map((target) => [target.id, target])),
		[data]
	);
	return <TargetsContext value={targets}>{children}</TargetsContext>;
}
