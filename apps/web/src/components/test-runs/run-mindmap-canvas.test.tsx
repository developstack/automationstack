import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { FullscreenButton } from "@/components/test-runs/run-mindmap-canvas";

vi.mock("@/components/test-runs/use-run-mindmap", () => ({
	useRunMindmap: () => null,
}));

it.each([
	[false, "全屏查看"],
	[true, "退出全屏"],
])("操作栏的全屏按钮：全屏为 %s 时显示「%s」", (active, name) => {
	const toggle = vi.fn();
	render(<FullscreenButton fullscreen={{ active, toggle }} />);
	fireEvent.click(screen.getByRole("button", { name }));
	expect(toggle).toHaveBeenCalledOnce();
});
