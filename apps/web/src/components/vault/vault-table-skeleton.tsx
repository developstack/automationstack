import {
	TableSkeleton,
	type TableSkeletonColumn,
} from "@/components/skeletons/table-skeleton";

const VAULT_SKELETON_COLUMNS: readonly TableSkeletonColumn[] = [
	{ head: "w-7", label: "名称", value: "w-3/5", width: "flex-1" },
	{ head: "w-7", label: "类型", value: "w-1/2", width: "w-20 shrink-0" },
	{ head: "w-7", label: "值", value: "w-4/5", width: "flex-1" },
	{ head: "w-7", label: "说明", value: "w-3/5", width: "flex-1" },
	{ head: "w-14", label: "最后修改", value: "w-3/4", width: "w-40 shrink-0" },
	{ head: "w-0", label: "操作", value: "w-full", width: "w-28 shrink-0" },
];

export function VaultTableSkeleton() {
	return (
		<TableSkeleton
			columns={VAULT_SKELETON_COLUMNS}
			label="Vault 加载中"
			rowHeight="h-11"
			rows={3}
		/>
	);
}
