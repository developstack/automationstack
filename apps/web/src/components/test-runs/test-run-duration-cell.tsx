import type { TestRun } from "@automationstack/db/schema/test-runs";
import { TableCell } from "@automationstack/ui/components/table";
import { cn } from "@automationstack/ui/lib/utils";

import {
	runDuration,
	runDurationLabel,
} from "@/components/test-runs/run-duration";

/** 测试任务列表的「耗时」列。还没有结束的测试任务算到现在，用次要文字显示。 */
export function TestRunDurationCell({ run }: { run: TestRun }) {
	const duration = runDuration(run, new Date());
	return (
		<TableCell
			className={cn(
				"whitespace-nowrap tabular-nums",
				duration.kind === "finished" ? undefined : "text-muted-foreground"
			)}
		>
			{runDurationLabel(duration)}
		</TableCell>
	);
}
