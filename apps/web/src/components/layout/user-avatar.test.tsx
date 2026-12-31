import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@automationstack/env/web", () => ({
	env: { VITE_SERVER_URL: "https://api.test/" },
}));

import { UserAvatar } from "./user-avatar";

/** variant="all" 的角色来自这三套，不包括 bloom。 */
const ALL_VARIANT_PACKS = /^(doodles|blocks|profiles)\//;

function avatarSvg(username: string) {
	const { container } = render(
		<UserAvatar user={{ avatarId: null, username }} />
	);
	const svg = container.querySelector("svg");
	if (svg === null) {
		throw new Error("头像没有渲染 svg");
	}
	return svg;
}

describe("UserAvatar：按用户名固定选一个角色的装饰头像", () => {
	it("同一个用户名每次渲染同一个角色，不同的用户名可以不同", () => {
		const names = ["alice", "bob", "carol", "dave", "erin", "frank"];
		const avatarOf = (name: string) =>
			avatarSvg(name).getAttribute("data-wf-id");
		expect(avatarOf("alice")).toMatch(ALL_VARIANT_PACKS);
		expect(avatarOf("alice")).toBe(avatarOf("alice"));
		expect(new Set(names.map(avatarOf)).size).toBeGreaterThan(1);
	});

	it("只作装饰，只在鼠标悬停时播放动画，不能获得焦点", () => {
		const svg = avatarSvg("alice");
		expect(svg.getAttribute("aria-hidden")).toBe("true");
		expect(svg.getAttribute("data-wf-motion")).toBe("hover");
		expect(svg.hasAttribute("tabindex")).toBe(false);
	});
});

it("显示上传的头像；图片不能显示时换成默认头像", () => {
	const { container } = render(
		<UserAvatar user={{ avatarId: "a1", username: "alice" }} />
	);
	const image = container.querySelector("img");
	expect(image?.getAttribute("src")).toBe("https://api.test/api/avatars/a1");
	if (image !== null) {
		fireEvent.error(image);
	}
	expect(container.querySelector("img")).toBeNull();
	expect(container.querySelector("svg")).not.toBeNull();
});
