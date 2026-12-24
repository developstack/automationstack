import { createFileRoute } from "@tanstack/react-router";

import { PageHeader } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { WORKSPACE_VIEW_LABELS } from "@/components/layout/workspace-path";
import { VaultTableSkeleton } from "@/components/vault/vault-table-skeleton";
import { VAULT_MAIN, VaultView } from "@/components/vault/vault-view";
import type { RouterAppContext } from "@/routes/__root";

interface VaultLoaderData {
	projectName: string;
}

const vaultLoader = async ({
	context,
	params,
}: {
	context: RouterAppContext;
	params: { projectId: string };
}): Promise<VaultLoaderData> => {
	const { orpc, queryClient } = context;
	const [project] = await Promise.all([
		queryClient.ensureQueryData(
			orpc.projects.get.queryOptions({ input: { id: params.projectId } })
		),
		queryClient.ensureQueryData(
			orpc.vault.list.queryOptions({
				input: { projectId: params.projectId },
			})
		),
	]);
	return { projectName: project.name };
};

export const Route = createFileRoute("/projects/$projectId/vault")({
	component: VaultPage,
	head: ({ loaderData }) => ({
		meta: [
			{ title: `${loaderData?.projectName ?? "项目"} · Vault · 测试用例平台` },
		],
	}),
	loader: vaultLoader,
	pendingComponent: VaultPending,
});

function VaultPending() {
	return (
		<PageTransition className={VAULT_MAIN} phase="pending">
			<PageHeader title={WORKSPACE_VIEW_LABELS.vault} />
			<VaultTableSkeleton />
		</PageTransition>
	);
}

function VaultPage() {
	const { projectId } = Route.useParams();
	return <VaultView projectId={projectId} />;
}
