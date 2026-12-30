import { buttonVariants } from "@automationstack/ui/components/button";
import { cn } from "@automationstack/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { useCallback } from "react";

import type { CaseLinkScope } from "@/components/cases/case-link-context";
import type { WorkspaceSearch } from "@/components/workspace/workspace-search";

const LINK_CLASS = cn(
	buttonVariants({ size: "inline", variant: "link" }),
	"underline underline-offset-2"
);

/** 打开一条用例的链接。 */
export function OpenCaseLink({
	caseId,
	scope: { newTab, projectId },
	text,
}: {
	caseId: string;
	scope: CaseLinkScope;
	text: string;
}) {
	const openCase = useCallback(
		(previous: WorkspaceSearch): WorkspaceSearch => ({
			...previous,
			caseId,
			history: undefined,
		}),
		[caseId]
	);
	if (newTab) {
		return (
			<Link
				className={LINK_CLASS}
				params={{ projectId }}
				rel="noopener"
				search={{ caseId }}
				target="_blank"
				to="/projects/$projectId"
			>
				{text}
			</Link>
		);
	}
	return (
		<Link
			className={LINK_CLASS}
			params={{ projectId }}
			search={openCase}
			to="/projects/$projectId"
		>
			{text}
		</Link>
	);
}
