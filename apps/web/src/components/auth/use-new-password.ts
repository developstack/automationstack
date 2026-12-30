import { useCallback, useState } from "react";

import {
	EMPTY_NEW_PASSWORD,
	isNewPasswordValid,
} from "@/components/auth/new-password-fields";

export function useNewPassword() {
	const [value, setValue] = useState(EMPTY_NEW_PASSWORD);
	const onPassword = useCallback(
		(password: string) => setValue((current) => ({ ...current, password })),
		[]
	);
	const onConfirm = useCallback(
		(confirm: string) => setValue((current) => ({ ...current, confirm })),
		[]
	);
	return {
		fields: { onConfirm, onPassword, value },
		valid: isNewPasswordValid(value),
	};
}
