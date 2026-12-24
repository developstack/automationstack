import { Avatar } from "@winkfold/avatars";

/**
 * 成员头像的图形。用户名决定角色：同一个用户名在所有页面中显示同一个角色。
 * 角色来自 doodles、blocks 和 profiles 三套。只有鼠标停在头像上时才播放动画。
 * 头像只作装饰：用户名由旁边的文字或按钮的名称提供。
 * 尺寸用 size-full!：侧栏菜单按钮用 [&_svg]:size-4 把其中的图标设为 16px，头像必须填满外层的容器。
 * 淡色的内描边显示头像的边缘：有的角色边缘是深色，在暗色背景上没有描边就看不出圆形。
 */
export function MemberAvatarArt({ name }: { name: string }) {
	return (
		<Avatar
			aria-hidden={true}
			className="size-full! rounded-full outline-1 outline-foreground/15 -outline-offset-1"
			motion="hover"
			name={name}
			shape="circle"
			size="100%"
			title={false}
			variant="all"
		/>
	);
}

export function UserAvatar({ username }: { username: string }) {
	return (
		<span aria-hidden="true" className="flex size-7 shrink-0 rounded-full">
			<MemberAvatarArt name={username} />
		</span>
	);
}
