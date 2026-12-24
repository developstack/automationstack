import { useCallback } from "react";

import type { SearchCaseLinks } from "@/components/cases/case-link-completion";
import { useCaseLinkScope } from "@/components/cases/case-link-context";
import { client } from "@/utils/orpc";

/** 搜索可以关联的用例。不在项目中时返回 undefined：编辑器不提供关联功能。 */
export function useCaseLinkSearch(): SearchCaseLinks | undefined {
	const projectId = useCaseLinkScope()?.projectId;
	const search = useCallback(
		(keyword: string) =>
			projectId === undefined
				? Promise.resolve([])
				: client.cases.linkOptions({ keyword, projectId }),
		[projectId]
	);
	return projectId === undefined ? undefined : search;
}
