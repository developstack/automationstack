import { REVIEW_COMMENT_MAX_LENGTH } from "@automationstack/api/schemas/test-run";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@automationstack/ui/components/alert-dialog";
import { Label } from "@automationstack/ui/components/label";
import { Textarea } from "@automationstack/ui/components/textarea";
import { type ChangeEvent, useCallback, useState } from "react";

import { useMarkRunReviewed } from "@/components/test-runs/use-test-run-mutations";
import { useCloseOnDismiss } from "@/components/use-close-on-dismiss";

const COMMENT_FIELD_ID = "run-review-comment";

export interface RunReviewDialogProps {
	onClose: () => void;
	open: boolean;
	runId: string;
	runName: string;
}

interface ReviewCommentFieldProps {
	onChange: (comment: string) => void;
	value: string;
}

function ReviewCommentField({ onChange, value }: ReviewCommentFieldProps) {
	const handleChange = useCallback(
		(event: ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value),
		[onChange]
	);
	return (
		<div className="flex flex-col gap-2">
			<Label htmlFor={COMMENT_FIELD_ID}>评审意见（选填）</Label>
			<Textarea
				className="max-h-64 min-h-28"
				id={COMMENT_FIELD_ID}
				maxLength={REVIEW_COMMENT_MAX_LENGTH}
				onChange={handleChange}
				placeholder="例如：评审结论、需要补充的用例、测试时要注意的地方"
				value={value}
			/>
		</div>
	);
}

/** 标记评审完成，并填写评审意见。取消或保存失败时保留已经填写的意见。 */
export function RunReviewDialog({
	onClose,
	open,
	runId,
	runName,
}: RunReviewDialogProps) {
	const [comment, setComment] = useState("");
	const markReviewed = useMarkRunReviewed();
	const handleOpenChange = useCloseOnDismiss(onClose);
	const handleConfirm = useCallback(() => {
		markReviewed.mutate(
			{ comment: comment.trim() || null, runId },
			{ onSuccess: onClose }
		);
	}, [comment, markReviewed, onClose, runId]);

	return (
		<AlertDialog onOpenChange={handleOpenChange} open={open}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>标记「{runName}」评审完成</AlertDialogTitle>
					<AlertDialogDescription>
						评审完成后可以开始测试。评审意见保存在「查看记录」的「评审记录」中。
					</AlertDialogDescription>
				</AlertDialogHeader>
				<ReviewCommentField onChange={setComment} value={comment} />
				<AlertDialogFooter>
					<AlertDialogCancel>取消</AlertDialogCancel>
					<AlertDialogAction
						disabled={markReviewed.isPending}
						onClick={handleConfirm}
					>
						评审完成
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
