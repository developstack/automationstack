import { Button } from "@automationstack/ui/components/button";
import { useMutation } from "@tanstack/react-query";
import { type ChangeEvent, useCallback, useRef } from "react";
import { toast } from "sonner";

import { useCurrentUser } from "@/components/auth/use-session";
import { UserAvatar } from "@/components/layout/user-avatar";
import { toAvatarUpload } from "@/components/profile/avatar-file";
import { useRefreshSession } from "@/components/profile/use-refresh-session";
import { SettingsSection } from "@/components/settings/settings-section";
import { client, orpc } from "@/utils/orpc";

function useAvatarActions() {
	const refresh = useRefreshSession();
	const upload = useMutation({
		meta: { failureAction: "上传头像" },
		mutationFn: async (file: File) =>
			client.profile.setAvatar(await toAvatarUpload(file)),
		onSuccess: async () => {
			await refresh();
			toast.success("头像已更新");
		},
	});
	const remove = useMutation(
		orpc.profile.removeAvatar.mutationOptions({
			meta: { failureAction: "恢复默认头像" },
			onSuccess: async () => {
				await refresh();
				toast.success("已恢复默认头像");
			},
		})
	);
	return { remove, upload };
}

function useFilePicker(onPick: (file: File) => void) {
	const inputRef = useRef<HTMLInputElement>(null);
	const openPicker = useCallback(() => inputRef.current?.click(), []);
	const handleFile = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			const [file] = event.target.files ?? [];
			// 清空后，再次选择同一个文件也会触发 change。
			event.target.value = "";
			if (file !== undefined) {
				onPick(file);
			}
		},
		[onPick]
	);
	return { handleFile, inputRef, openPicker };
}

export function AvatarSection() {
	const user = useCurrentUser();
	const { remove, upload } = useAvatarActions();
	const pending = remove.isPending || upload.isPending;
	const { mutate: mutateRemove } = remove;
	const { handleFile, inputRef, openPicker } = useFilePicker(upload.mutate);
	const handleRemove = useCallback(() => mutateRemove({}), [mutateRemove]);

	return (
		<SettingsSection
			description="图片会裁成正方形。没有上传时，按用户名显示默认头像。"
			headingId="profile-avatar-heading"
			title="头像"
		>
			<div className="flex items-center gap-4">
				<UserAvatar className="size-16" user={user} />
				<div className="flex flex-wrap gap-2">
					<input
						accept="image/png,image/jpeg,image/webp"
						aria-label="选择头像图片"
						className="hidden"
						onChange={handleFile}
						ref={inputRef}
						type="file"
					/>
					<Button
						disabled={pending}
						onClick={openPicker}
						type="button"
						variant="outline"
					>
						{upload.isPending ? "上传中…" : "上传头像"}
					</Button>
					{user.avatarId === null ? null : (
						<Button
							disabled={pending}
							onClick={handleRemove}
							type="button"
							variant="ghost"
						>
							恢复默认头像
						</Button>
					)}
				</div>
			</div>
		</SettingsSection>
	);
}
