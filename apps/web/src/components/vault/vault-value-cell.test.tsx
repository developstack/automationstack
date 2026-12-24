import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { REVEAL_DURATION_MS } from "@/components/vault/vault-masked-value";
import type { VaultEntryItem } from "@/components/vault/vault-meta";
import { VaultValueCell } from "@/components/vault/vault-value-cell";

const api = vi.hoisted(() => ({
	reveal: vi.fn<(input: unknown) => Promise<{ value: string }>>(),
}));

vi.mock("@/utils/orpc", () => ({
	orpc: {
		vault: {
			reveal: {
				mutationOptions: (options: object) => ({
					...options,
					mutationFn: api.reveal,
				}),
			},
		},
	},
}));

const MASKED: VaultEntryItem = {
	description: null,
	id: "e1",
	name: "token",
	type: "masked",
	updatedAt: new Date("2026-12-01T00:00:00Z"),
	updatedByName: "alice",
	value: null,
};

function renderCell(entry: VaultEntryItem) {
	render(
		<QueryClientProvider client={new QueryClient()}>
			<VaultValueCell entry={entry} projectId="p1" />
		</QueryClientProvider>
	);
}

async function submitPassword(password: string) {
	fireEvent.click(screen.getByRole("button", { name: "查看「token」的值" }));
	fireEvent.change(screen.getByLabelText("登录密码"), {
		target: { value: password },
	});
	fireEvent.click(screen.getByRole("button", { name: "查看" }));
	await act(() => vi.advanceTimersByTimeAsync(0));
}

beforeEach(() => {
	vi.useFakeTimers();
	api.reveal.mockReset();
});

afterEach(() => {
	vi.useRealTimers();
});

describe("VaultValueCell", () => {
	it("明文：直接显示，不需要密码", () => {
		renderCell({ ...MASKED, type: "plain", value: "https://a" });
		expect(screen.getByText("https://a")).toBeTruthy();
		expect(
			screen.queryByRole("button", { name: "查看「token」的值" })
		).toBeNull();
	});

	it("隐藏：输入密码后显示，30 秒后自动隐藏", async () => {
		api.reveal.mockResolvedValue({ value: "top-secret" });
		renderCell(MASKED);
		expect(screen.queryByText("top-secret")).toBeNull();
		await submitPassword("right");
		expect(api.reveal.mock.calls[0]?.[0]).toEqual({
			id: "e1",
			password: "right",
			projectId: "p1",
		});
		expect(screen.getByText("top-secret")).toBeTruthy();
		await act(() => vi.advanceTimersByTimeAsync(REVEAL_DURATION_MS));
		expect(screen.queryByText("top-secret")).toBeNull();
	});

	it("密码错误：显示原因，不显示值", async () => {
		api.reveal.mockRejectedValue(new Error("密码错误"));
		renderCell(MASKED);
		await submitPassword("wrong");
		expect(screen.getByText("密码错误")).toBeTruthy();
		expect(screen.getByLabelText("登录密码")).toBeTruthy();
	});
});
