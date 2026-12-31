import type { UserRole } from "@automationstack/db/schema/users";
import { ORPCError } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import { orpc } from "@/utils/orpc";

export interface InviteFailure {
	email: string;
	message: string;
}

export interface InviteResult {
	failures: InviteFailure[];
	/** 可以再次发送的邮箱：发送失败的，以及停止后没有发送的。 */
	retry: string[];
	sent: number;
	/** 没有尝试发送的邮箱数。 */
	skipped: number;
}

interface InviteProgress {
	done: number;
	total: number;
}

/** 只和一个邮箱有关的错误。出现其他错误时，后面的邮箱也会失败，所以停止发送。 */
const SINGLE_EMAIL_ERRORS = new Set(["BAD_REQUEST", "CONFLICT"]);

const errorCode = (error: unknown) =>
	error instanceof ORPCError ? error.code : null;

/** oRPC 在输入没有通过服务端检查时使用的消息。这里只有邮箱可能不正确。 */
const INPUT_REJECTED = "Input validation failed";

function failureReason(error: unknown): string {
	if (!(error instanceof Error)) {
		return "发送失败";
	}
	return error.message === INPUT_REJECTED ? "邮箱格式不正确" : error.message;
}

type SendInvitation = (email: string) => Promise<unknown>;

/** 逐个发送邀请。每次只发一封，避免邮件服务器限制发送频率。 */
export async function sendInvitations(
	emails: readonly string[],
	send: SendInvitation,
	{
		isStopped,
		onProgress,
	}: { isStopped: () => boolean; onProgress: (done: number) => void }
): Promise<InviteResult> {
	const failures: InviteFailure[] = [];
	const retry: string[] = [];
	let done = 0;
	let fatal = false;
	for (const email of emails) {
		if (fatal || isStopped()) {
			break;
		}
		try {
			// biome-ignore lint/performance/noAwaitInLoops: 必须逐封发送
			await send(email);
		} catch (error) {
			const code = errorCode(error);
			failures.push({ email, message: failureReason(error) });
			// 已有账号或已被邀请的邮箱，再次发送也会失败。
			if (code !== "CONFLICT") {
				retry.push(email);
			}
			fatal = code === null || !SINGLE_EMAIL_ERRORS.has(code);
		}
		done += 1;
		onProgress(done);
	}
	return {
		failures,
		retry: [...retry, ...emails.slice(done)],
		sent: done - failures.length,
		skipped: emails.length - done,
	};
}

export function useInviteUsers() {
	const queryClient = useQueryClient();
	const { mutateAsync } = useMutation(
		orpc.userInvitations.create.mutationOptions({
			meta: { suppressErrorToast: true },
		})
	);
	const [progress, setProgress] = useState<InviteProgress | null>(null);
	const stopped = useRef(false);
	const stop = useCallback(() => {
		stopped.current = true;
	}, []);
	// 离开页面后不再发送剩下的邀请。
	useEffect(() => stop, [stop]);

	const invite = useCallback(
		async (emails: readonly string[], role: UserRole) => {
			stopped.current = false;
			const total = emails.length;
			setProgress({ done: 0, total });
			const result = await sendInvitations(
				emails,
				(email) => mutateAsync({ email, role }),
				{
					isStopped: () => stopped.current,
					onProgress: (done) => setProgress({ done, total }),
				}
			);
			setProgress(null);
			queryClient.invalidateQueries({
				queryKey: orpc.userInvitations.list.key(),
			});
			return result;
		},
		[mutateAsync, queryClient]
	);

	return { invite, progress, stop };
}
