import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RunReviewDialog } from "@/components/test-runs/run-review-dialog";

const mutate = vi.fn();

vi.mock("@/components/test-runs/use-test-run-mutations", () => ({
	useMarkRunReviewed: () => ({ isPending: false, mutate }),
}));

beforeEach(() => mutate.mockClear());

describe("RunReviewDialog：标记评审完成，意见选填", () => {
	it.each([
		["不填意见", "", null],
		["填了意见", "  补充退款用例  ", "补充退款用例"],
	])("%s", (_name, typed, comment) => {
		const onClose = vi.fn();
		render(
			<RunReviewDialog onClose={onClose} open runId="r1" runName="回归" />
		);
		fireEvent.change(screen.getByLabelText("评审意见（选填）"), {
			target: { value: typed },
		});
		fireEvent.click(screen.getByRole("button", { name: "评审完成" }));
		expect(mutate).toHaveBeenCalledWith(
			{ comment, runId: "r1" },
			{ onSuccess: onClose }
		);
		expect(onClose).not.toHaveBeenCalled();
	});
});
