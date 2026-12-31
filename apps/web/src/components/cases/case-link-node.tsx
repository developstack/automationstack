import {
	useCaseLinkScope,
	useCaseLinkTargets,
} from "@/components/cases/case-link-context";
import { OpenCaseLink } from "@/components/cases/open-case-link";
import { HintTooltip } from "@/components/interaction/hint-tooltip";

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
