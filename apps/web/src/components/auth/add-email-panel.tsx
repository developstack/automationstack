import { Button, buttonVariants } from "@automationstack/ui/components/button";
import { Link, Navigate } from "@tanstack/react-router";

import { AuthCard } from "@/components/auth/auth-card";
import { useCurrentUser } from "@/components/auth/use-session";
import { useLogout } from "@/components/layout/user-menu";
import { EmailForm } from "@/components/profile/email-form";

/** 没有邮箱的用户登录后先到这里。邮箱验证后自动进入平台。 */
export function AddEmailPanel() {
	const user = useCurrentUser();
	const logout = useLogout();
	if (!user.emailRequired) {
		return <Navigate replace={true} to="/projects" />;
	}
	return (
		<AuthCard
			description={`账号「${user.username}」还没有邮箱。验证邮箱后才能继续使用，忘记密码时也用它重置。`}
			title="补充邮箱"
		>
			<EmailForm>
				{user.role === "admin" ? (
					<Link
						className={buttonVariants({ variant: "ghost" })}
						to="/settings/mail"
					>
						邮件设置
					</Link>
				) : null}
				<Button onClick={logout} type="button" variant="outline">
					退出登录
				</Button>
			</EmailForm>
		</AuthCard>
	);
}
