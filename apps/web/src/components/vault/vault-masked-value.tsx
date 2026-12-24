import { Button } from "@automationstack/ui/components/button";
import { useCallback, useEffect, useState } from "react";

import type { VaultEntryItem } from "@/components/vault/vault-meta";
import { VaultRevealDialog } from "@/components/vault/vault-reveal-dialog";
import { VaultValueText } from "@/components/vault/vault-value-text";

/** 隐藏的值显示这么久以后自动隐藏。 */
export const REVEAL_DURATION_MS = 30_000;

const MASK = "••••••••";

/** 查看过的值只保存在这个组件中：自动隐藏或离开页面后，再次查看必须重新输入密码。 */
function useRevealedValue() {
	const [revealed, setRevealed] = useState<string | null>(null);
	const hide = useCallback(() => setRevealed(null), []);
	useEffect(() => {
		// 没有显示值时，hide 不改变状态。
		const timer = setTimeout(hide, REVEAL_DURATION_MS);
		return () => clearTimeout(timer);
	}, [hide, revealed]);
	return { hide, revealed, setRevealed };
}

function HiddenValue({ name, onAsk }: { name: string; onAsk: () => void }) {
	return (
		<>
			<span aria-hidden="true">{MASK}</span>
			<Button
				aria-label={`查看「${name}」的值`}
				onClick={onAsk}
				size="sm"
				variant="ghost"
			>
				查看
			</Button>
		</>
	);
}

function RevealedValue({
	name,
	onHide,
	value,
}: {
	name: string;
	onHide: () => void;
	value: string;
}) {
	return (
		<>
			<VaultValueText name={name} value={value} />
			<Button
				aria-label={`隐藏「${name}」的值`}
				onClick={onHide}
				size="sm"
				variant="ghost"
			>
				隐藏
			</Button>
		</>
	);
}

/** 隐藏的值：输入登录密码后显示，然后自动隐藏。 */
export function VaultMaskedValue({
	entry,
	projectId,
}: {
	entry: VaultEntryItem;
	projectId: string;
}) {
	const { hide, revealed, setRevealed } = useRevealedValue();
	const [asking, setAsking] = useState(false);
	const ask = useCallback(() => setAsking(true), []);
	const cancel = useCallback(() => setAsking(false), []);
	const handleRevealed = useCallback(
		(value: string) => {
			setRevealed(value);
			setAsking(false);
		},
		[setRevealed]
	);

	return (
		<>
			{revealed === null ? (
				<HiddenValue name={entry.name} onAsk={ask} />
			) : (
				<RevealedValue name={entry.name} onHide={hide} value={revealed} />
			)}
			<VaultRevealDialog
				entry={entry}
				onClose={cancel}
				onRevealed={handleRevealed}
				open={asking}
				projectId={projectId}
			/>
		</>
	);
}
