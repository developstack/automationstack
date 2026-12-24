import { readFileSync } from "node:fs";
import { join } from "node:path";

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AgentInstallCard } from "@/components/settings/agent-install-card";
import skillVersion from "@/components/settings/agent-setup/skill-version.json";

const copyText = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock("@/utils/clipboard", () => ({ copyText }));
vi.mock("sonner", () => ({ toast }));

const SCRIPT_FILE = join(
	import.meta.dirname,
	"../../../public/install-agent-skill.sh"
);

const INSTALL =
	"curl -fsSLO https://web.test/install-agent-skill.sh && sh install-agent-skill.sh --url https://api.test/mcp --scope user";

beforeEach(() => {
	vi.clearAllMocks();
	render(
		<AgentInstallCard
			mcpUrl="https://api.test/mcp"
			scriptUrl="https://web.test/install-agent-skill.sh"
		/>
	);
});

describe("AgentInstallCard", () => {
	it.each([
		["复制安装命令", INSTALL],
		["复制更新命令", `${INSTALL} --skill-only`],
	])("%s：命令中有当前平台的地址", async (name, command) => {
		copyText.mockResolvedValue(true);
		fireEvent.click(screen.getByRole("button", { name }));
		expect(copyText).toHaveBeenCalledWith(command);
		await vi.waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(`已${name}`)
		);
	});

	it("复制失败时提示手动复制", async () => {
		copyText.mockResolvedValue(false);
		fireEvent.click(screen.getByRole("button", { name: "复制安装命令" }));
		await vi.waitFor(() => expect(toast.error).toHaveBeenCalled());
	});

	it("显示的更新日期与安装脚本中的日期相同", () => {
		const script = readFileSync(SCRIPT_FILE, "utf-8");
		expect(script).toContain(`SKILL_UPDATED_AT="${skillVersion.updatedAt}"`);
		expect(screen.getByText(skillVersion.updatedAt)).toBeTruthy();
	});
});
