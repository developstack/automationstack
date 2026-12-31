import { useQuery } from "@tanstack/react-query";

import { useSession } from "@/components/auth/use-session";
import {
	type AssigneeOption,
	buildAssigneeOptions,
} from "@/components/test-runs/run-assignee-options";
import { orpc } from "@/utils/orpc";

/** 可以指派的人和当前用户的 id。当前用户是第一个选项。 */
export function useAssigneeOptions(projectId: string) {
	const { user } = useSession();
	const membersQuery = useQuery(
		orpc.projectMembers.list.queryOptions({ input: { projectId } })
	);
	const options: AssigneeOption[] =
		user === null || user === undefined
			? []
			: buildAssigneeOptions(user, membersQuery.data ?? []);
	return { options, selfId: user?.id };
}
