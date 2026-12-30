import { Avatar } from "@winkfold/avatars";
import { useCallback, useState } from "react";

import { avatarUrl } from "@/utils/avatar-url";

/**
 * 尺寸用 size-full!：侧栏菜单按钮用 [&_svg]:size-4 把其中的图标设为 16px，头像必须填满外层的容器。
 * 淡色的内描边显示头像的边缘：有的头像边缘是深色，在暗色背景上没有描边就看不出圆形。
 */
const AVATAR_CLASS =
	"size-full! rounded-full outline-1 outline-foreground/15 -outline-offset-1";

/** 用户名决定角色。角色来自 doodles、blocks 和 profiles 三套。只有鼠标停在头像上时才播放动画。 */
function DefaultAvatar({ name }: { name: string }) {
	return (
		<Avatar
			aria-hidden={true}
			className={AVATAR_CLASS}
			motion="hover"
			name={name}
			shape="circle"
			size="100%"
			title={false}
			variant="all"
		/>
	);
}

function UploadedAvatar({
	avatarId,
	name,
}: {
	avatarId: string;
	name: string;
}) {
	const [failed, setFailed] = useState(false);
	const handleError = useCallback(() => setFailed(true), []);
	if (failed) {
		return <DefaultAvatar name={name} />;
	}
	return (
		// biome-ignore lint/a11y/noNoninteractiveElementInteractions: onError 不是用户操作，只在图片不能显示时换成默认头像
		<img
			alt=""
			className={`${AVATAR_CLASS} object-cover`}
			height={256}
			onError={handleError}
			src={avatarUrl(avatarId)}
			width={256}
		/>
	);
}

interface MemberAvatarArtProps {
	/** 上传的头像。为 null 或图片不能显示时，按用户名显示默认头像。 */
	avatarId: string | null;
	name: string;
}

/** 成员头像的图形。头像只作装饰：用户名由旁边的文字或按钮的名称提供。 */
export function MemberAvatarArt({ avatarId, name }: MemberAvatarArtProps) {
	return avatarId === null ? (
		<DefaultAvatar name={name} />
	) : (
		<UploadedAvatar avatarId={avatarId} key={avatarId} name={name} />
	);
}
