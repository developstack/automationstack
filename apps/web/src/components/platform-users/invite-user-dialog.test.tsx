import { ORPCError } from "@orpc/client";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { InviteUserDialog } from "@/components/platform-users/invite-user-dialog";
import { renderWithQuery } from "@/test-dom-fixtures";

const mocks = vi.hoisted(() => ({ create: vi.fn() }));

vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("@/utils/orpc", () => ({
	orpc: {
		userInvitations: {
			create: {
				mutationOptions: (options: object) => ({
					...options,
					mutationFn: mocks.create,
				}),
			},
			list: { key: () => ["invitations"] },
		},
	},
}));

const onClose = vi.fn();
const field = () => screen.getByRole<HTMLTextAreaElement>("textbox");
const sentTo = () => mocks.create.mock.calls.map(([input]) => input.email);

function submit(text: string, button: string) {
	renderWithQuery(<InviteUserDialog onClose={onClose} open={true} />);
	fireEvent.change(field(), { target: { value: text } });
	fireEvent.click(screen.getByRole("button", { name: button }));
}

/** 按邮箱决定失败的错误，其他邮箱发送成功。 */
function failFor(errors: Record<string, Error>) {
	mocks.create.mockImplementation(({ email }: { email: string }) =>
		errors[email] ? Promise.reject(errors[email]) : Promise.resolve({ email })
	);
}

beforeEach(() => {
	vi.resetAllMocks();
	failFor({});
});

it("逐个发送，全部成功后关闭", async () => {
	submit("a@x.com\nb@x.com, a@x.com", "发送 2 封邀请");
	await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
	expect(mocks.create.mock.calls.map(([input]) => input)).toEqual([
		{ email: "a@x.com", role: "tester" },
		{ email: "b@x.com", role: "tester" },
	]);
});

it("格式错误时不发送任何邮件", () => {
	submit("a@x.com\nbob", "发送 2 封邀请");
	expect(screen.getByText("邮箱格式不正确：bob")).toBeTruthy();
	expect(mocks.create).not.toHaveBeenCalled();
});

it("部分失败：继续发送其他邮箱，输入框只保留可以重试的邮箱", async () => {
	failFor({
		"a@x.com": new ORPCError("CONFLICT", { message: "这个邮箱已经有账号" }),
		"b@x.com": new ORPCError("BAD_REQUEST", { message: "邮件发送失败" }),
		"张@x.com": new ORPCError("BAD_REQUEST", {
			message: "Input validation failed",
		}),
	});
	submit("a@x.com b@x.com 张@x.com c@x.com", "发送 4 封邀请");
	expect(await screen.findByText("已发送 1 封，3 封失败")).toBeTruthy();
	expect(screen.getByText("张@x.com：邮箱格式不正确")).toBeTruthy();
	expect(screen.getByText("a@x.com：这个邮箱已经有账号")).toBeTruthy();
	expect(field().value).toBe("b@x.com\n张@x.com");
	expect(onClose).not.toHaveBeenCalled();
});

it.each([
	["没有邮件设置", new ORPCError("PRECONDITION_FAILED", { message: "x" })],
	["网络错误", new Error("x")],
])("%s：不再发送后面的邮件", async (_name, error) => {
	failFor({ "a@x.com": error });
	submit("a@x.com b@x.com", "发送 2 封邀请");
	expect(
		await screen.findByText("已发送 0 封，1 封失败，1 封没有发送")
	).toBeTruthy();
	expect(sentTo()).toEqual(["a@x.com"]);
	expect(field().value).toBe("a@x.com\nb@x.com");
});

it("发送时显示进度，不能关闭弹窗，可以停止", async () => {
	let finish: (value: unknown) => void = () => undefined;
	mocks.create.mockImplementation(
		() =>
			new Promise((resolve) => {
				finish = resolve;
			})
	);
	submit("a@x.com b@x.com", "发送 2 封邀请");
	expect(await screen.findByText("发送中 0/2")).toBeTruthy();
	await waitFor(() => expect(mocks.create).toHaveBeenCalledOnce());
	fireEvent.keyDown(field(), { key: "Escape" });
	expect(onClose).not.toHaveBeenCalled();
	fireEvent.click(screen.getByRole("button", { name: "停止发送" }));
	finish({});
	expect(await screen.findByText("已发送 1 封，1 封没有发送")).toBeTruthy();
	expect(sentTo()).toEqual(["a@x.com"]);
	expect(field().value).toBe("b@x.com");
});
