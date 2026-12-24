import { buttonVariants } from "@automationstack/ui/components/button";
import { cn } from "@automationstack/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { useCallback } from "react";

import {
	type CaseLinkScope,
	useCaseLinkScope,
	useCaseLinkTargets,
} from "@/components/cases/case-link-context";
import { HintTooltip } from "@/components/interaction/hint-tooltip";
import type { WorkspaceSearch } from "@/components/workspace/workspace-search";

const LINK_CLASS = cn(
	buttonVariants({ size: "inline", variant: "link" }),
	"underline underline-offset-2"
);

function OpenCaseLink({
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

/** 正文中指向另一条用例的链接：显示用例现在的名称，点击打开这条用例。 */
export function CaseLinkNode({
	caseId,
	label,
}: {
	caseId: string;
	label: string;
}) {
	const scope = useCaseLinkScope();
	const targets = useCaseLinkTargets();
	if (scope === null) {
		return <span>@{label}</span>;
	}
	const target = targets?.get(caseId);
	if (targets !== null && target === undefined) {
		return (
			<HintTooltip label="用例已删除，或者不在这个项目中">
				<span className="text-muted-foreground line-through">@{label}</span>
			</HintTooltip>
		);
	}
	const suffix = target?.status === "deprecated" ? "（已废弃）" : "";
	return (
		<OpenCaseLink
			caseId={caseId}
			scope={scope}
			text={`@${target?.name ?? label}${suffix}`}
		/>
	);
}
