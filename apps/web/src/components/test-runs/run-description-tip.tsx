import { Button } from "@automationstack/ui/components/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@automationstack/ui/components/popover";
import { InfoIcon } from "lucide-react";

const HOVER_DELAY_MS = 150;

/**
 * 测试任务的说明：名称旁边的图标，悬停、点击或按 Enter 时显示全文。没有说明时不显示图标。
 * 使用 Popover，不使用 Tooltip：说明可以很长，要能滚动和选中文字，在触摸屏上也能打开。
 */
export function RunDescriptionTip({
	description,
	runName,
}: {
	description: string | null;
	runName: string;
}) {
	const text = description?.trim() ?? "";
	if (text === "") {
		return null;
	}
	return (
		<Popover>
			<PopoverTrigger
				delay={HOVER_DELAY_MS}
				openOnHover={true}
				render={
					<Button
						aria-label={`查看「${runName}」的说明`}
						className="text-muted-foreground"
						size="icon-xs"
						type="button"
						variant="ghost"
					>
						<InfoIcon aria-hidden="true" />
					</Button>
				}
			/>
			<PopoverContent className="max-h-64 overflow-y-auto">
				<p className="whitespace-pre-wrap break-words">{text}</p>
			</PopoverContent>
		</Popover>
	);
}
