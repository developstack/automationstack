import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { RunAssigneeField } from "@/components/test-runs/run-assignee-field";
import { pickOption, renderWithQuery } from "@/test-dom-fixtures";

const members = [
	{ disabledAt: null, userId: "u-alice", username: "alice" },
	{ disabledAt: null, userId: "u-bob", username: "bob" },
	{ disabledAt: new Date(), userId: "u-carol", username: "carol" },
];
const session = vi.hoisted(() => ({
	user: { id: "u-alice", username: "alice" },
}));

vi.mock("@/components/auth/use-session", () => ({
	useSession: () => ({ isPending: false, user: session.user }),
}));
vi.mock("@/utils/orpc", () => ({
	orpc: {
		projectMembers: {
			list: {
				queryOptions: () => ({
					queryFn: async () => members,
					queryKey: ["projectMembers", "list"],
				}),
			},
		},
	},
}));

async function openField(value?: string) {
	const onChange = vi.fn();
	renderWithQuery(
		<RunAssigneeField onChange={onChange} projectId="p1" value={value} />
	);
	const trigger = screen.getByRole("combobox", { name: "指派给" });
	const shown = trigger.textContent;
	fireEvent.click(trigger);
	await screen.findByRole("option", { name: "bob" });
	const options = screen
		.getAllByRole("option")
		.map((option) => option.textContent);
	return { onChange, options, shown };
}

describe("RunAssigneeField：新建测试任务的指派人", () => {
	it("默认是自己；可以选其他项目成员，不列出已停用的账号", async () => {
		session.user = { id: "u-alice", username: "alice" };
		const { onChange, options, shown } = await openField();
		expect(shown).toContain("alice（我）");
		expect(options).toEqual(["alice（我）", "bob"]);
		await pickOption("bob");
		expect(onChange).toHaveBeenCalledWith("u-bob");
	});

	it("改回自己：清除选择，由服务端指派给创建者", async () => {
		session.user = { id: "u-alice", username: "alice" };
		const { onChange } = await openField("u-bob");
		await pickOption("alice（我）");
		expect(onChange).toHaveBeenCalledWith(undefined);
	});

	it("管理员不在项目中：自己仍然是第一个选项", async () => {
		session.user = { id: "u-root", username: "root" };
		const { options } = await openField();
		expect(options).toEqual(["root（我）", "alice", "bob"]);
	});
});
