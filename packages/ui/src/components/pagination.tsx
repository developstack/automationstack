import { Button } from "@automationstack/ui/components/button";
import { cn } from "@automationstack/ui/lib/utils";
import {
	ChevronLeftIcon,
	ChevronRightIcon,
	MoreHorizontalIcon,
} from "lucide-react";
import type * as React from "react";

/*
 * 来自 shadcn 的 pagination（base-lyra）。本地修改：
 * 1. PaginationLink 是按钮，不是链接。列表通过回调换页，有的列表的页码不在地址中。
 * 2. 文字和无障碍名称改为中文。
 */

function Pagination({
	className,
	"aria-label": ariaLabel = "分页",
	...props
}: React.ComponentProps<"nav">) {
	return (
		<nav
			aria-label={ariaLabel}
			className={cn("mx-auto flex w-full justify-center", className)}
			data-slot="pagination"
			{...props}
		/>
	);
}

function PaginationContent({
	className,
	...props
}: React.ComponentProps<"ul">) {
	return (
		<ul
			className={cn("flex items-center gap-0.5", className)}
			data-slot="pagination-content"
			{...props}
		/>
	);
}

function PaginationItem(props: React.ComponentProps<"li">) {
	return <li data-slot="pagination-item" {...props} />;
}

type PaginationLinkProps = {
	isActive?: boolean;
} & React.ComponentProps<typeof Button>;

function PaginationLink({
	className,
	isActive,
	size = "icon",
	...props
}: PaginationLinkProps) {
	return (
		<Button
			aria-current={isActive ? "page" : undefined}
			className={cn("numeric", className)}
			data-active={isActive}
			data-slot="pagination-link"
			size={size}
			type="button"
			variant={isActive ? "outline" : "ghost"}
			{...props}
		/>
	);
}

function PaginationPrevious({
	className,
	text = "上一页",
	...props
}: PaginationLinkProps & { text?: string }) {
	return (
		<PaginationLink
			aria-label={text}
			className={cn("pl-1.5!", className)}
			size="default"
			{...props}
		>
			<ChevronLeftIcon data-icon="inline-start" />
			<span className="hidden sm:block">{text}</span>
		</PaginationLink>
	);
}

function PaginationNext({
	className,
	text = "下一页",
	...props
}: PaginationLinkProps & { text?: string }) {
	return (
		<PaginationLink
			aria-label={text}
			className={cn("pr-1.5!", className)}
			size="default"
			{...props}
		>
			<span className="hidden sm:block">{text}</span>
			<ChevronRightIcon data-icon="inline-end" />
		</PaginationLink>
	);
}

function PaginationEllipsis({
	className,
	...props
}: React.ComponentProps<"span">) {
	return (
		<span
			aria-hidden
			className={cn(
				"flex size-8 items-center justify-center text-muted-foreground [&_svg:not([class*='size-'])]:size-4",
				className
			)}
			data-slot="pagination-ellipsis"
			{...props}
		>
			<MoreHorizontalIcon />
			<span className="sr-only">更多页</span>
		</span>
	);
}

export {
	Pagination,
	PaginationContent,
	PaginationEllipsis,
	PaginationItem,
	PaginationLink,
	PaginationNext,
	PaginationPrevious,
};
