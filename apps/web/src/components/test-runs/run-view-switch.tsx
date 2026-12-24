import {
	ToggleGroup,
	ToggleGroupItem,
} from "@automationstack/ui/components/toggle-group";
import { ListIcon, NetworkIcon } from "lucide-react";
import { useCallback } from "react";

/** 测试任务页的两种显示方式：列表用于执行，脑图用于评审。 */
export type RunView = "list" | "mindmap";

export function RunViewSwitch({
	onChange,
	value,
}: {
	onChange: (view: RunView) => void;
	value: RunView;
}) {
	const handleChange = useCallback(
		([next]: string[]) => {
			// 再次点击选中的一项时，数组是空的，显示方式不变
			if (next === "list" || next === "mindmap") {
				onChange(next);
			}
		},
		[onChange]
	);
	return (
		<ToggleGroup
			aria-label="显示方式"
			onValueChange={handleChange}
			value={[value]}
			variant="segmented"
		>
			<ToggleGroupItem value="list">
				<ListIcon aria-hidden="true" />
				列表
			</ToggleGroupItem>
			<ToggleGroupItem value="mindmap">
				<NetworkIcon aria-hidden="true" />
				脑图
			</ToggleGroupItem>
		</ToggleGroup>
	);
}
