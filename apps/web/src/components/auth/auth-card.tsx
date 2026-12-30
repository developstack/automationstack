import { buttonVariants } from "@automationstack/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@automationstack/ui/components/card";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { PageTransition } from "@/components/layout/page-transition";
import { LOGIN_PATHNAME } from "@/utils/session-expiry";

/** 没有登录也能打开的单卡片页面的外框。 */
export function AuthPage({ children }: { children: ReactNode }) {
	return (
		<PageTransition className="flex min-h-svh items-center justify-center px-4 py-10">
			{children}
		</PageTransition>
	);
}

export function AuthCard({
	children,
	description,
	title,
}: {
	children: ReactNode;
	description: string;
	title: string;
}) {
	return (
		<Card className="w-full max-w-sm">
			<CardHeader>
				<CardTitle>
					<h1>{title}</h1>
				</CardTitle>
				<CardDescription>{description}</CardDescription>
			</CardHeader>
			<CardContent>{children}</CardContent>
		</Card>
	);
}

export function BackToLogin() {
	return (
		<Link
			className={buttonVariants({ variant: "outline" })}
			to={LOGIN_PATHNAME}
		>
			返回登录
		</Link>
	);
}
