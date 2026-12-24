import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RunDescriptionTip } from "@/components/test-runs/run-description-tip";

describe("RunDescriptionTip", () => {
	it("点击图标显示说明的全文", async () => {
		render(<RunDescriptionTip description="只测支付模块" runName="回归" />);
		expect(screen.queryByText("只测支付模块")).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "查看「回归」的说明" }));
		expect(await screen.findByText("只测支付模块")).toBeTruthy();
	});

	it.each([null, "", "  "])("说明是 %j 时不显示图标", (description) => {
		render(<RunDescriptionTip description={description} runName="回归" />);
		expect(screen.queryByRole("button")).toBeNull();
	});
});
