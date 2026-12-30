import { cn } from "@automationstack/ui/lib/utils";
import type { ReactNode } from "react";

import { MemberAvatarArt } from "@/components/layout/member-avatar-art";

export const PRESENCE_AVATAR_CLASS =
	"flex size-6 shrink-0 select-none items-center justify-center rounded-full font-medium text-presence-label ring-2 ring-background focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2";

export const PRESENCE_OVERFLOW_CLASS = "bg-muted text-muted-foreground";

export interface PresenceAvatarRenderProps {
	children: ReactNode;
	className: string;
}

interface PresenceAvatarProps {
	avatarId: string | null;
	className?: string;
	name: string;
	render?: (props: PresenceAvatarRenderProps) => ReactNode;
}

const renderDecorativeAvatar = (
	props: PresenceAvatarRenderProps
): ReactNode => <span aria-hidden={true} {...props} />;

export function PresenceAvatar({
	avatarId,
	className,
	name,
	render = renderDecorativeAvatar,
}: PresenceAvatarProps): ReactNode {
	return render({
		children: <MemberAvatarArt avatarId={avatarId} name={name} />,
		className: cn(PRESENCE_AVATAR_CLASS, className),
	});
}
