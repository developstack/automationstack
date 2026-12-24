import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import {
	formatRunListPane,
	parseRunListPane,
	useRunListPane,
} from "@/components/test-runs/run-list-pane";
import { RunListRail } from "@/components/test-runs/run-list-rail";
import { RunListSplitter } from "@/components/test-runs/run-list-splitter";

vi.mock("@/components/layout/sidebar-state", () => ({
	readPreferenceCookie: (name: string) =>
		document.cookie
			.split("; ")
			.find((part) => part.startsWith(`${name}=`))
			?.split("=")[1] ?? null,
}));

function Pane() {
	const pane = useRunListPane();
	return (
		<>
			<div />
			<RunListSplitter pane={pane} />
			<button onClick={pane.close} type="button">
				收起
			</button>
			<output>{formatRunListPane(pane)}</output>
		</>
	);
}

const state = () => screen.getByRole("status").textContent;

beforeEach(() => {
	// biome-ignore lint/suspicious/noDocumentCookie: 清除前一个测试的偏好
	document.cookie = "run_list_pane=; path=/; max-age=0";
});

describe("用例列表的宽度", () => {
	it.each([
		[null, { open: true, width: 384 }],
		["500", { open: true, width: 500 }],
		["500.closed", { open: false, width: 500 }],
		["10", { open: true, width: 288 }],
		["9999", { open: true, width: 720 }],
		["坏的值", { open: true, width: 384 }],
	])("读取 %s", (value, expected) => {
		expect(parseRunListPane(value)).toEqual(expected);
	});

	it("方向键、Home、End 和双击改变宽度，重新打开时恢复", () => {
		const { unmount } = render(<Pane />);
		const splitter = screen.getByRole("separator");
		const press = (key: string) => {
			fireEvent.keyDown(splitter, { key });
			return state();
		};
		expect(press("ArrowRight")).toBe("400");
		expect(press("End")).toBe("720");
		expect(press("Home")).toBe("288");
		expect(press("ArrowLeft")).toBe("288");
		fireEvent.doubleClick(splitter);
		expect(state()).toBe("384");
		press("ArrowRight");
		fireEvent.click(screen.getByRole("button", { name: "收起" }));
		unmount();
		render(<Pane />);
		expect(state()).toBe("400.closed");
	});
});

describe("收起后的窄栏", () => {
	const cases = ["r1", "r2", "r3"].map(
		(id) => ({ runCase: { id } }) as unknown as RunCaseDetail
	);

	it.each([
		["r1", [["下一条用例", "r2"]]],
		[
			"r2",
			[
				["上一条用例", "r1"],
				["下一条用例", "r3"],
			],
		],
		["r3", [["上一条用例", "r2"]]],
	])("选中 %s 时切换到相邻的用例", (selected, expected) => {
		const onSelect = vi.fn();
		render(
			<RunListRail
				cases={cases}
				onExpand={vi.fn()}
				onSelect={onSelect}
				selectedRunCaseId={selected}
			/>
		);
		for (const name of ["上一条用例", "下一条用例"]) {
			fireEvent.click(screen.getByRole("button", { name }));
		}
		expect(onSelect.mock.calls).toEqual(expected.map(([, id]) => [id]));
	});
});
