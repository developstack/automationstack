import type { AppRouterClient } from "@automationstack/api/routers/index";
import { buttonVariants } from "@automationstack/ui/components/button";
import { Skeleton } from "@automationstack/ui/components/skeleton";
import { cn } from "@automationstack/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { useCaseLinkScope } from "@/components/cases/case-link-context";
import { formatDateTime } from "@/components/cases/case-meta";
import { OpenCaseLink } from "@/components/cases/open-case-link";
import { RunCaseResultBadge } from "@/components/test-runs/run-case-result-badge";
import { orpc } from "@/utils/orpc";

type CaseRelationsData = Awaited<
	ReturnType<AppRouterClient["cases"]["relations"]>
>;

const EMPTY_CLASS = "text-muted-foreground text-sm";

function LatestExecution({
	execution,
	projectId,
}: {
	execution: CaseRelationsData["latestExecution"];
	projectId: string;
}) {
	if (execution === null) {
		return <p className={EMPTY_CLASS}>还没有执行过。</p>;
	}
	const { caseVersion, comment, executedAt, executedByName, result } =
		execution;
	const details = [
		formatDateTime(executedAt),
		executedByName,
		caseVersion === null ? null : `v${caseVersion}`,
	].filter((item) => item !== null);
	return (
		<div className="flex flex-col gap-1 text-sm">
			<div className="flex flex-wrap items-center gap-2">
				<RunCaseResultBadge result={result} size="sm" />
				<Link
					className={cn(
						buttonVariants({ size: "inline", variant: "link" }),
						"min-w-0 break-words"
					)}
					params={{ projectId, runId: execution.runId }}
					to="/projects/$projectId/test-runs/$runId"
				>
					{execution.runName}
				</Link>
				<span className="numeric text-muted-foreground text-xs">
					{details.join(" · ")}
				</span>
			</div>
			{comment ? <p className="whitespace-pre-wrap">{comment}</p> : null}
		</div>
	);
}

function ReferencedBy({
	cases,
	projectId,
}: {
	cases: CaseRelationsData["referencedBy"];
	projectId: string;
}) {
	const scope = useCaseLinkScope() ?? { newTab: false, projectId };
	if (cases.length === 0) {
		return <p className={EMPTY_CLASS}>没有用例引用它。</p>;
	}
	return (
		<ul className="flex flex-col items-start gap-1 text-sm">
			{cases.map(({ id, name, status }) => (
				<li key={id}>
					<OpenCaseLink
						caseId={id}
						scope={scope}
						text={status === "deprecated" ? `${name}（已废弃）` : name}
					/>
				</li>
			))}
		</ul>
	);
}

/** 用例详情的底部：最近一次执行，以及正文中引用这条用例的用例。 */
export function CaseRelations({
	caseId,
	projectId,
}: {
	caseId: string;
	projectId: string;
}) {
	// 执行结果在测试任务中改变，所以每次打开详情都重新读取
	const query = useQuery(
		orpc.cases.relations.queryOptions({ input: { id: caseId }, staleTime: 0 })
	);
	if (query.data === undefined) {
		return query.isError ? (
			<p className={EMPTY_CLASS}>没有读取到执行结果和引用关系。</p>
		) : (
			<Skeleton className="h-16 rounded-md" />
		);
	}
	return (
		<>
			<section className="flex flex-col gap-2">
				<h3 className="eyebrow">最近执行</h3>
				<LatestExecution
					execution={query.data.latestExecution}
					projectId={projectId}
				/>
			</section>
			<section className="flex flex-col gap-2">
				<h3 className="eyebrow">被引用</h3>
				<ReferencedBy cases={query.data.referencedBy} projectId={projectId} />
			</section>
		</>
	);
}
