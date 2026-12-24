import type { RunViewer } from "@automationstack/api/lib/test-run-access";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ReportUnlockButton } from "@/components/test-runs/report-unlock-button";

vi.mock("@/components/test-runs/unlock-run-dialog", () => ({
	UnlockRunDialog: () => null,
}));
vi.mock("@/components/test-runs/use-run-viewer", () => ({
	useRunViewer: () => viewerState.current,
}));

const viewerState = vi.hoisted(() => ({
	current: null as RunViewer | null,
}));

describe("ReportUnlockButton：只有管理员看到「解锁」", () => {
	it.each<[string, RunViewer | null, boolean]>([
		["管理员", { platformRole: "admin", userId: "admin" }, true],
		["普通用户", { platformRole: "member", userId: "bob" }, false],
		["会话加载中", null, false],
	])("%s", (_name, viewer, visible) => {
		viewerState.current = viewer;
		render(<ReportUnlockButton runId="run-1" runName="回归测试" />);
		expect(screen.queryByRole("button", { name: "解锁" }) !== null).toBe(
			visible
		);
	});
});
