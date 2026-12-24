import { Button } from "@automationstack/ui/components/button";
import { CopyIcon } from "lucide-react";
import { useCallback } from "react";
import { toast } from "sonner";

import { buildAgentInstallCommands } from "@/components/settings/agent-install-commands";
import skillVersion from "@/components/settings/agent-setup/skill-version.json";
import { copyText } from "@/utils/clipboard";

function InstallCommand({
	command,
	description,
	label,
	primary = false,
}: {
	command: string;
	description: string;
	label: string;
	primary?: boolean;
}) {
	const handleCopy = useCallback(async () => {
		if (await copyText(command)) {
			toast.success(`已复制${label}`);
			return;
		}
		toast.error("复制失败，请手动选中命令后复制");
	}, [command, label]);
	return (
		<div className="flex flex-col gap-2">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="text-muted-foreground text-xs">{description}</p>
				<Button
					onClick={handleCopy}
					size="sm"
					type="button"
					variant={primary ? "default" : "outline"}
				>
					<CopyIcon aria-hidden="true" />
					复制{label}
				</Button>
			</div>
			<pre className="overflow-x-auto rounded-md border bg-muted p-3 font-mono text-xs leading-relaxed">
				<code>{command}</code>
			</pre>
		</div>
	);
}

/** 一行命令安装或更新 skill，并显示 skill 的更新日期。 */
export function AgentInstallCard({
	mcpUrl,
	scriptUrl,
}: {
	mcpUrl: string;
	scriptUrl: string;
}) {
	const commands = buildAgentInstallCommands({ mcpUrl, scriptUrl });
	return (
		<div className="flex flex-col gap-4 rounded-lg border p-4">
			<div className="flex flex-col gap-1">
				<h3 className="font-medium text-sm">安装 skill</h3>
				<p className="text-muted-foreground text-xs">
					skill 更新日期：
					<time className="numeric" dateTime={skillVersion.updatedAt}>
						{skillVersion.updatedAt}
					</time>
					。运行 <code className="font-mono">{commands.installedDate}</code>{" "}
					查看已安装的日期。文件不存在，或者日期较早时，请更新。
				</p>
			</div>
			<InstallCommand
				command={commands.install}
				description="第一次使用：安装 skill，并写入 MCP 配置。在命令末尾加 --dry-run 只预览，不写入文件。"
				label="安装命令"
				primary={true}
			/>
			<InstallCommand
				command={commands.update}
				description="已经安装过：只更新 skill，不改变 MCP 配置。"
				label="更新命令"
			/>
		</div>
	);
}
