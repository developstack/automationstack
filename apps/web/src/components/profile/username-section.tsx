import { Button } from "@automationstack/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useCallback, useState } from "react";
import { toast } from "sonner";

import { useCurrentUser } from "@/components/auth/use-session";
import { PlatformUserField } from "@/components/platform-users/platform-user-field";
import { PlatformUserFormError } from "@/components/platform-users/platform-user-form-error";
import {
	USERNAME_HINT,
	validateUsername,
} from "@/components/platform-users/platform-user-meta";
import { useRefreshSession } from "@/components/profile/use-refresh-session";
import { SettingsSection } from "@/components/settings/settings-section";
import { orpc } from "@/utils/orpc";

function useSaveUsername(onSaved: (username: string) => void) {
	const refresh = useRefreshSession();
	return useMutation(
		orpc.profile.setUsername.mutationOptions({
			meta: { suppressErrorToast: true },
			onSuccess: async (saved) => {
				onSaved(saved.username);
				await refresh();
				toast.success("用户名已修改，下次用新用户名登录");
			},
		})
	);
}

export function UsernameSection() {
	const user = useCurrentUser();
	const [username, setUsername] = useState(user.username);
	const save = useSaveUsername(setUsername);
	const { mutate } = save;
	const error = validateUsername(username);
	const unchanged = username.trim() === user.username;
	const handleSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			if (validateUsername(username) === null) {
				mutate({ username });
			}
		},
		[mutate, username]
	);

	return (
		<SettingsSection
			description="用户名用于登录，也显示给其他成员。以前的用例和版本记录仍然显示旧用户名。"
			headingId="profile-username-heading"
			title="用户名"
		>
			<form
				className="flex flex-col gap-4"
				noValidate={true}
				onSubmit={handleSubmit}
			>
				<PlatformUserField
					autoComplete="username"
					error={error}
					hint={USERNAME_HINT}
					id="profile-username"
					label="用户名"
					onChange={setUsername}
					value={username}
				/>
				<PlatformUserFormError message={save.error?.message} />
				<div className="flex justify-end">
					<Button disabled={save.isPending || unchanged} type="submit">
						{save.isPending ? "保存中…" : "保存用户名"}
					</Button>
				</div>
			</form>
		</SettingsSection>
	);
}
