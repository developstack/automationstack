import { Button } from "@automationstack/ui/components/button";
import { CopyIcon } from "lucide-react";
import { useCallback } from "react";
import { toast } from "sonner";

import { copyText } from "@/utils/clipboard";

/** 显示一个值和复制按钮。 */
export function VaultValueText({
	name,
	value,
}: {
	name: string;
	value: string;
}) {
	const handleCopy = useCallback(() => {
		copyText(value).then((copied) => {
			if (copied) {
				toast.success(`已复制「${name}」的值`);
				return;
			}
			toast.error("复制失败，请手动选中后复制");
		});
	}, [name, value]);

	return (
		<>
			<span className="whitespace-pre-wrap break-all font-mono text-xs">
				{value}
			</span>
			<Button
				aria-label={`复制「${name}」的值`}
				onClick={handleCopy}
				size="icon"
				variant="ghost"
			>
				<CopyIcon aria-hidden="true" />
			</Button>
		</>
	);
}
