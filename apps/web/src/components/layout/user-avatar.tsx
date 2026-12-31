import { cn } from "@automationstack/ui/lib/utils";

import { MemberAvatarArt } from "@/components/layout/member-avatar-art";

interface UserAvatarProps {
	className?: string;
	user: { avatarId: string | null; username: string };
}

export function UserAvatar({ className, user }: UserAvatarProps) {
	return (
		<span
			aria-hidden="true"
			className={cn("flex size-7 shrink-0 rounded-full", className)}
		>
			<MemberAvatarArt avatarId={user.avatarId} name={user.username} />
		</span>
	);
}
