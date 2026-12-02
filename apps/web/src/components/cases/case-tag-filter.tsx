import { Button } from "@automationstack/ui/components/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@automationstack/ui/components/popover";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@automationstack/ui/components/toggle-group";
import { useQuery } from "@tanstack/react-query";
import { TagIcon } from "lucide-react";
import { useCallback, useMemo } from "react";

import { orpc } from "@/utils/orpc";

const NO_TAGS: string[] = [];

const EMPTY_TEXT = {
	module: "这个模块中的用例还没有打过标签。",
	project: "该项目下的用例还没有打过标签。",
} as const;

interface TagOptionsProps {
	emptyText: string;
	failed: boolean;
	loading: boolean;
	onChange: (tags: string[]) => void;
	onRetry: () => void;
	options: string[];
	selected: string[];
}

function TagOptions({
	emptyText,
	failed,
	loading,
	onChange,
	onRetry,
	options,
	selected,
}: TagOptionsProps) {
	const handleValueChange = useCallback(
		(groupValue: string[]) => onChange(groupValue),
		[onChange]
	);
	if (loading) {
		return <p className="text-muted-foreground">正在加载标签……</p>;
	}
	if (failed) {
		return (
			<div className="flex flex-col items-start gap-2" role="alert">
				<p className="text-muted-foreground">标签加载失败。</p>
				<Button onClick={onRetry} size="sm" type="button" variant="outline">
					重试
				</Button>
			</div>
		);
	}
	if (options.length === 0) {
		return <p className="text-muted-foreground">{emptyText}</p>;
	}
	return (
		<ToggleGroup
			aria-label="按标签筛选"
			className="w-full flex-wrap"
			multiple={true}
			onValueChange={handleValueChange}
			size="sm"
			value={selected}
			variant="outline"
		>
			{options.map((tag) => (
				<ToggleGroupItem key={tag} value={tag}>
					{tag}
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}

function tagTriggerLabel(count: number): string {
	return count === 0 ? "按标签筛选" : `按标签筛选，已选 ${count} 个`;
}

/** 弹出层的触发按钮。PopoverTrigger 的 render 需要一个直接接收触发属性的元素，所以返回元素而不是组件。 */
function tagTriggerButton(count: number) {
	return (
		<Button aria-label={tagTriggerLabel(count)} type="button" variant="outline">
			<TagIcon data-icon="inline-start" />
			标签
			{count === 0 ? null : (
				<span className="numeric rounded-sm bg-muted px-1 text-muted-foreground text-xs">
					{count}
				</span>
			)}
		</Button>
	);
}

/**
 * 标签的选项。已选的标签可能不在选项中，例如换了模块，所以把它们加在最后，使用户可以取消。
 */
export function tagOptionsWithSelected(
	options: readonly string[],
	selected: readonly string[]
): string[] {
	const missing = selected.filter((tag) => !options.includes(tag));
	return [...options, ...missing];
}

/** 选了模块时用这个模块和它的子模块中用例的标签；没选模块时用项目中全部用例的标签。 */
function useCaseTags(projectId: string, moduleId: string | undefined) {
	const tagsQuery = useQuery(
		orpc.cases.listTags.queryOptions({ input: { moduleId, projectId } })
	);
	const { refetch } = tagsQuery;
	const retry = useCallback(() => {
		refetch().catch(() => undefined);
	}, [refetch]);
	return {
		failed: tagsQuery.isError,
		loading: tagsQuery.isPending,
		options: tagsQuery.data ?? NO_TAGS,
		retry,
	};
}

interface CaseTagFilterProps {
	/** 当前选中的模块。标签来自这个模块和它的子模块中的用例。 */
	moduleId: string | undefined;
	onChange: (tags: string[]) => void;
	projectId: string;
	tags: string[];
}

export function CaseTagFilter({
	moduleId,
	onChange,
	projectId,
	tags,
}: CaseTagFilterProps) {
	const caseTags = useCaseTags(projectId, moduleId);
	const options = useMemo(
		() => tagOptionsWithSelected(caseTags.options, tags),
		[caseTags.options, tags]
	);
	const clear = useCallback(() => onChange(NO_TAGS), [onChange]);

	return (
		<Popover>
			<PopoverTrigger render={tagTriggerButton(tags.length)} />
			<PopoverContent align="start">
				<TagOptions
					emptyText={EMPTY_TEXT[moduleId === undefined ? "project" : "module"]}
					failed={caseTags.failed}
					loading={caseTags.loading}
					onChange={onChange}
					onRetry={caseTags.retry}
					options={options}
					selected={tags}
				/>
				{tags.length > 0 ? (
					<Button
						className="self-start"
						onClick={clear}
						size="sm"
						type="button"
						variant="ghost"
					>
						清除标签
					</Button>
				) : null}
			</PopoverContent>
		</Popover>
	);
}
