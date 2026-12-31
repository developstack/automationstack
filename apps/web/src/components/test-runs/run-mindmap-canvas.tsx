import { Button } from "@automationstack/ui/components/button";
import { cn } from "@automationstack/ui/lib/utils";
import "mind-elixir/style.css";
import "@/components/mindmap/mindmap-pan.css";
import "@/components/mindmap/mindmap-theme.css";
import { MaximizeIcon, MinimizeIcon } from "lucide-react";
import type { MindElixirData } from "mind-elixir";
import { type ReactNode, useRef } from "react";

import {
	type MindmapFullscreen,
	useMindmapFullscreen,
} from "@/components/mindmap/mindmap-fullscreen";
import { MindmapToolbar } from "@/components/mindmap/mindmap-toolbar";
import { useRunMindmap } from "@/components/test-runs/use-run-mindmap";

/** 操作栏右边的全屏按钮。窗口较窄时，画布右下角的工具栏可能在屏幕外。 */
export function FullscreenButton({
	fullscreen,
}: {
	fullscreen: MindmapFullscreen;
}) {
	const Icon = fullscreen.active ? MinimizeIcon : MaximizeIcon;
	return (
		<Button
			onClick={fullscreen.toggle}
			size="sm"
			type="button"
			variant="outline"
		>
			<Icon aria-hidden="true" data-icon="inline-start" />
			{fullscreen.active ? "退出全屏" : "全屏查看"}
		</Button>
	);
}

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
			<div className="flex min-h-12 shrink-0 items-center gap-2 border-b bg-card px-3 py-2">
				{actions}
				<FullscreenButton fullscreen={fullscreen} />
			</div>
			<div className="relative min-h-0 flex-1">
				<div className="h-full w-full" ref={containerRef} />
				{mind === null ? null : (
					<MindmapToolbar fullscreen={fullscreen} viewport={mind} />
				)}
			</div>
		</div>
	);
}
