import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RunCaseDetail } from "@/components/test-runs/run-execution-meta";
import {
	ORDER_SAVE_DELAY_MS,
	useRunCaseOrder,
} from "@/components/test-runs/use-run-case-order";

const mocks = vi.hoisted(() => ({ reorderCases: vi.fn() }));

vi.mock("@/utils/orpc", () => ({
	client: { testRuns: { reorderCases: mocks.reorderCases } },
	orpc: {
		testRuns: {
			get: { queryOptions: () => ({ queryKey: ["testRuns", "get"] }) },
			key: () => ["testRuns"],
		},
	},
}));

const detail = (id: string, moduleId = "m1") =>
	({ runCase: { id }, testCase: { moduleId } }) as unknown as RunCaseDetail;

const SERVER = [detail("a"), detail("x", "m2"), detail("b"), detail("c")];

function setup() {
	const queryClient = new QueryClient();
	queryClient.setQueryData(["testRuns", "get"], { cases: SERVER });
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	const hook = renderHook(
		({ cases }: { cases: RunCaseDetail[] }) => useRunCaseOrder("run", cases),
		{ initialProps: { cases: SERVER }, wrapper }
	);
	const move = (activeId: string, overId: string) =>
		act(() => hook.result.current.moveCase(activeId, overId));
	const order = () =>
		hook.result.current.cases.map((item) => item.runCase.id).join("");
	const cached = () =>
		queryClient
			.getQueryData<{ cases: RunCaseDetail[] }>(["testRuns", "get"])
			?.cases.map((item) => item.runCase.id)
			.join("");
	return { cached, hook, move, order };
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const sentIds = () =>
	mocks.reorderCases.mock.calls.map(([input]) => input.runCaseIds.join(""));

beforeEach(() => {
	vi.useFakeTimers();
	mocks.reorderCases.mockReset().mockResolvedValue({ changed: true });
});
afterEach(() => vi.useRealTimers());

describe("useRunCaseOrder：拖动后马上显示，停止拖动后保存一次", () => {
	it("sends one request with the last order after several drags", async () => {
		const { cached, move, order } = setup();
		move("c", "a");
		expect(order()).toBe("cxab");
		await wait(ORDER_SAVE_DELAY_MS - 1);
		move("b", "a");
		expect(order()).toBe("cxba");
		await wait(ORDER_SAVE_DELAY_MS - 1);
		expect(mocks.reorderCases).not.toHaveBeenCalled();
		await wait(1);
		expect(sentIds()).toEqual(["cba"]);
		expect(cached()).toBe("cxba");
	});

	it.each([
		["the case returns to its place", ["b", "c"], ["c", "b"]],
		["the target is in another module", ["a", "x"], ["b", "x"]],
	])("sends no request when %s", async (_name, first, second) => {
		const { move, order } = setup();
		move(first[0] as string, first[1] as string);
		move(second[0] as string, second[1] as string);
		expect(order()).toBe("axbc");
		await wait(ORDER_SAVE_DELAY_MS * 2);
		expect(mocks.reorderCases).not.toHaveBeenCalled();
	});

	it("keeps the new order when the list refreshes before the save", () => {
		const { hook, move, order } = setup();
		move("c", "a");
		hook.rerender({ cases: [...SERVER, detail("d")] });
		expect(order()).toBe("cxabd");
	});

	it("saves one order at a time, and saves a move back during a save", async () => {
		let finish: (value: unknown) => void = () => undefined;
		mocks.reorderCases.mockReturnValueOnce(
			new Promise((resolve) => {
				finish = resolve;
			})
		);
		const { cached, move } = setup();
		move("b", "c");
		await wait(ORDER_SAVE_DELAY_MS);
		move("b", "c");
		await wait(ORDER_SAVE_DELAY_MS);
		expect(sentIds()).toEqual(["cb"]);
		finish({ changed: true });
		await wait(0);
		expect(sentIds()).toEqual(["cb", "bc"]);
		expect(cached()).toBe("axbc");
	});

	it("shows the server order again when the save fails", async () => {
		mocks.reorderCases.mockRejectedValue(new Error("locked"));
		const { move, order } = setup();
		move("c", "a");
		await wait(ORDER_SAVE_DELAY_MS);
		expect(order()).toBe("axbc");
	});

	it.each([
		["the page reloads", () => window.dispatchEvent(new Event("beforeunload"))],
		["the page closes", () => window.dispatchEvent(new Event("pagehide"))],
		["the user leaves the test run", (unmount: () => void) => unmount()],
	])("saves immediately when %s", async (_name, leave) => {
		const { hook, move } = setup();
		move("c", "a");
		act(() => {
			leave(hook.unmount);
		});
		await wait(0);
		expect(sentIds()).toEqual(["cab"]);
		expect(mocks.reorderCases.mock.calls[0]?.[1]).toEqual({
			context: { keepalive: true },
		});
	});
});
