export interface AssigneeOption {
	label: string;
	value: string;
}

interface AssignableMember {
	disabledAt: Date | null;
	userId: string;
	username: string;
}

/**
 * 可以指派的人：当前用户在最前面，然后是其他没有停用的项目成员。
 * 管理员可以不是项目成员，所以当前用户不从成员列表中取。
 */
export function buildAssigneeOptions(
	self: { id: string; username: string },
	members: readonly AssignableMember[]
): AssigneeOption[] {
	const others = members.filter(
		(member) => member.disabledAt === null && member.userId !== self.id
	);
	return [
		{ label: `${self.username}（我）`, value: self.id },
		...others.map((member) => ({
			label: member.username,
			value: member.userId,
		})),
	];
}
