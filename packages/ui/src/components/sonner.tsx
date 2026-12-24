"use client";

import {
	CircleCheckIcon,
	InfoIcon,
	Loader2Icon,
	OctagonXIcon,
	TriangleAlertIcon,
} from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({
	position = "top-center",
	theme = "system",
	...props
}: ToasterProps) => (
	<Sonner
		className="toaster group"
		containerAriaLabel="通知"
		icons={{
			error: <OctagonXIcon className="size-4" />,
			info: <InfoIcon className="size-4" />,
			loading: <Loader2Icon className="size-4 animate-spin" />,
			success: <CircleCheckIcon className="size-4" />,
			warning: <TriangleAlertIcon className="size-4" />,
		}}
		position={position}
		style={
			{
				"--border-radius": "var(--radius-lg)",
				"--normal-bg": "var(--popover)",
				"--normal-border": "var(--border)",
				"--normal-text": "var(--popover-foreground)",
			} as React.CSSProperties
		}
		theme={theme}
		toastOptions={{
			classNames: {
				toast: "cn-toast",
			},
		}}
		{...props}
	/>
);

export { Toaster };
