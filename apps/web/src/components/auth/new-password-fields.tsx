import { PlatformUserField } from "@/components/platform-users/platform-user-field";
import {
	PASSWORD_HINT,
	validatePassword,
} from "@/components/platform-users/platform-user-meta";

export interface NewPassword {
	confirm: string;
	password: string;
}

export const EMPTY_NEW_PASSWORD: NewPassword = { confirm: "", password: "" };

function confirmError({ confirm, password }: NewPassword): string | null {
	return confirm === password ? null : "两次输入的密码不一致";
}

export function isNewPasswordValid(value: NewPassword): boolean {
	return (
		validatePassword(value.password) === null && confirmError(value) === null
	);
}

interface NewPasswordFieldsProps {
	onConfirm: (confirm: string) => void;
	onPassword: (password: string) => void;
	/** 提交过一次后才显示错误。 */
	showErrors: boolean;
	value: NewPassword;
}

/** 设置新密码的两个输入框：密码和确认密码。 */
export function NewPasswordFields({
	onConfirm,
	onPassword,
	showErrors,
	value,
}: NewPasswordFieldsProps) {
	return (
		<>
			<PlatformUserField
				autoComplete="new-password"
				error={showErrors ? validatePassword(value.password) : null}
				hint={PASSWORD_HINT}
				id="new-password"
				label="密码"
				onChange={onPassword}
				revealable={true}
				type="password"
				value={value.password}
			/>
			<PlatformUserField
				autoComplete="new-password"
				error={showErrors ? confirmError(value) : null}
				hint="再输入一次密码"
				id="new-password-confirm"
				label="确认密码"
				onChange={onConfirm}
				revealable={true}
				type="password"
				value={value.confirm}
			/>
		</>
	);
}
