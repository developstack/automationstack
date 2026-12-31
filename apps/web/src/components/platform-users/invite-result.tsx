import type { InviteResult } from "@/components/platform-users/use-invite-users";

/** 有邮箱没有发送成功时，说明结果和每个邮箱的原因。 */
export function InviteResultSummary({ result }: { result: InviteResult }) {
	const { failures, sent, skipped } = result;
	const parts = [
		`已发送 ${sent} 封`,
		...(failures.length > 0 ? [`${failures.length} 封失败`] : []),
		...(skipped > 0 ? [`${skipped} 封没有发送`] : []),
	];
	return (
		<div className="flex flex-col gap-1 text-xs" role="alert">
			<p className="font-medium">{parts.join("，")}</p>
			{failures.length > 0 ? (
				<ul className="flex max-h-32 flex-col gap-1 overflow-y-auto text-destructive">
					{failures.map(({ email, message }) => (
						<li className="break-all" key={email}>
							{email}：{message}
						</li>
					))}
				</ul>
			) : null}
		</div>
	);
}
