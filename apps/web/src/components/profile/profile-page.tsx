import { ChangePasswordFieldsForm } from "@/components/auth/change-password-form";
import { useCurrentUser } from "@/components/auth/use-session";
import type { HeaderPathItem } from "@/components/layout/header-path";
import { PageHeader } from "@/components/layout/page-header";
import { PlatformPageShell } from "@/components/layout/platform-page-shell";
import { AvatarSection } from "@/components/profile/avatar-section";
import { EmailForm } from "@/components/profile/email-form";
import { UsernameSection } from "@/components/profile/username-section";
import { SettingsSection } from "@/components/settings/settings-section";

const TITLE = "账号设置";

const PATH: readonly HeaderPathItem[] = [
	{ current: true, key: "profile", label: TITLE },
];

const stayOnPage = () => undefined;

function EmailSection() {
	const { email } = useCurrentUser();
	return (
		<SettingsSection
			description="忘记密码时，重置链接发到这个邮箱。"
			headingId="profile-email-heading"
			title="邮箱"
		>
			<p className="text-sm">当前邮箱：{email ?? "还没有邮箱"}</p>
			<EmailForm />
		</SettingsSection>
	);
}

export function ProfilePage() {
	return (
		<PlatformPageShell path={PATH} phase="ready">
			<PageHeader title={TITLE} />
			<div className="flex max-w-3xl flex-col gap-8">
				<AvatarSection />
				<UsernameSection />
				<EmailSection />
				<SettingsSection
					description="修改登录密码。"
					headingId="profile-password-heading"
					title="密码"
				>
					<ChangePasswordFieldsForm onChanged={stayOnPage} />
				</SettingsSection>
			</div>
		</PlatformPageShell>
	);
}
