interface InstallAddresses {
	mcpUrl: string;
	scriptUrl: string;
}

export interface AgentInstallCommands {
	/** 安装 skill 并写入 MCP 配置。 */
	install: string;
	/** 查看这台电脑上已安装的 skill 的更新日期。 */
	installedDate: string;
	/** 只更新 skill，不改变 MCP 配置。 */
	update: string;
}

export function buildAgentInstallCommands({
	mcpUrl,
	scriptUrl,
}: InstallAddresses): AgentInstallCommands {
	const install = `curl -fsSLO ${scriptUrl} && sh install-agent-skill.sh --url ${mcpUrl} --scope user`;
	return {
		install,
		installedDate: "cat ~/.agents/skills/testcase-authoring/VERSION",
		update: `${install} --skill-only`,
	};
}
