import { cn } from "@automationstack/ui/lib/utils";
import "mind-elixir/style.css";
import "@/components/mindmap/mindmap-pan.css";
import "@/components/mindmap/mindmap-theme.css";
import type { MindElixirData } from "mind-elixir";
import { type ReactNode, useRef } from "react";

import { useMindmapFullscreen } from "@/components/mindmap/mindmap-fullscreen";
import { MindmapToolbar } from "@/components/mindmap/mindmap-toolbar";
import { useRunMindmap } from "@/components/test-runs/use-run-mindmap";

/** 测试任务脑图的画布。全屏时操作栏留在画布上方，评审时可以直接补用例。 */
export function RunMindmapCanvas({
	actions,
	data,
	onSelect,
}: {
	actions: ReactNode;
	data: MindElixirData;
	onSelect: (nodeId: string | null) => void;
}) {
	const containerRef = useRef<HTMLDivElement>(null);
	const mind = useRunMindmap(containerRef, data, onSelect);
	const fullscreen = useMindmapFullscreen(mind);
	return (
		<div
			className={cn(
				"flex flex-col bg-background",
				fullscreen.active ? "fixed inset-0 z-40" : "h-full min-h-0 w-full"
			)}
		>
			{actions}
			<div className="relative min-h-0 flex-1">
				<div className="h-full w-full" ref={containerRef} />
				{mind === null ? null : (
					<MindmapToolbar fullscreen={fullscreen} viewport={mind} />
				)}
			</div>
		</div>
	);
}
