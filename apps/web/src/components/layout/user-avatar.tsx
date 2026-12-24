import { MemberAvatarArt } from "@/components/layout/member-avatar-art";

export function UserAvatar({ username }: { username: string }) {
	return (
		<span aria-hidden="true" className="flex size-7 shrink-0 rounded-full">
			<MemberAvatarArt name={username} />
		</span>
	);
}
