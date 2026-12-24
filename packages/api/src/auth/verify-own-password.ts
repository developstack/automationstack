import { verifyPassword } from "@automationstack/db/password";
import type { User } from "@automationstack/db/schema/users";

import {
	checkLoginGate,
	recordLoginFailure,
	recordLoginSuccess,
	runInVerificationSlot,
} from "../lib/login-rate-limit";

export type OwnPasswordOutcome =
	| { kind: "no-password" }
	| { kind: "ok" }
	| { kind: "rate-limited" }
	| { kind: "wrong" };

/**
 * 已登录的用户再次输入自己的登录密码。连续输错时限流，规则与登录相同。
 * clientIp 为 null 时只按用户限流：正常使用不占用同一个 IP 的登录次数。
 */
export async function verifyOwnPassword(
	user: Pick<User, "passwordHash" | "username">,
	password: string,
	clientIp: string | null
): Promise<OwnPasswordOutcome> {
	const storedHash = user.passwordHash;
	if (storedHash === null) {
		return { kind: "no-password" };
	}
	const attempt = { clientIp, username: user.username };
	if (checkLoginGate(attempt).kind === "rejected") {
		return { kind: "rate-limited" };
	}
	const verification = await runInVerificationSlot(() =>
		verifyPassword(password, storedHash)
	);
	if (verification.kind === "saturated") {
		return { kind: "rate-limited" };
	}
	if (!verification.value) {
		recordLoginFailure(attempt);
		return { kind: "wrong" };
	}
	recordLoginSuccess(attempt);
	return { kind: "ok" };
}
