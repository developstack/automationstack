import {
	Pagination,
	PaginationContent,
	PaginationEllipsis,
	PaginationItem,
	PaginationLink,
	PaginationNext,
	PaginationPrevious,
} from "@automationstack/ui/components/pagination";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@automationstack/ui/components/select";
import { useCallback } from "react";

import { pageItems } from "@/components/interaction/page-items";

/** 列表的页数。没有结果时也是 1 页。 */
export function pageCount(total: number, pageSize: number): number {
	return Math.max(Math.ceil(total / pageSize), 1);
}

export interface ListPaginationProps {
	/** 分页导航的无障碍名称，例如「用例分页」。 */
	label: string;
	onPageChange: (page: number) => void;
	/** 给出时显示「每页条数」，用户可以选择 pageSizeOptions 中的一个。 */
	onPageSizeChange?: (pageSize: number) => void;
	page: number;
	/** 每页的条数。 */
	pageSize: number;
	pageSizeOptions?: readonly number[];
	total: number;
}

interface PageSizeSelectProps {
	onChange: (pageSize: number) => void;
	options: readonly number[];
	value: number;
}

function PageSizeSelect({ onChange, options, value }: PageSizeSelectProps) {
	const items = options.map((option) => ({
		label: `${option} 条`,
		value: String(option),
	}));
	const handleValueChange = useCallback(
		(next: string | null) => {
			if (next !== null) {
				onChange(Number(next));
			}
		},
		[onChange]
	);
	return (
		<div className="flex items-center gap-1.5 text-muted-foreground text-xs">
			<span aria-hidden="true">每页</span>
			<Select
				items={items}
				onValueChange={handleValueChange}
				value={String(value)}
			>
				<SelectTrigger aria-label="每页显示的条数" size="sm">
					<SelectValue className="numeric" />
				</SelectTrigger>
				<SelectContent>
					{items.map((item) => (
						<SelectItem key={item.value} value={item.value}>
							{item.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}

interface PageLinksProps {
	label: string;
	onPageChange: (page: number) => void;
	page: number;
	pages: number;
}

/** 上一页、页码和下一页。在第一页和最后一页时，对应的按钮不能点击，但保留焦点。 */
function PageLinks({ label, onPageChange, page, pages }: PageLinksProps) {
	const atFirst = page <= 1;
	const atLast = page >= pages;
	const goPrevious = useCallback(() => {
		if (!atFirst) {
			onPageChange(page - 1);
		}
	}, [atFirst, onPageChange, page]);
	const goNext = useCallback(() => {
		if (!atLast) {
			onPageChange(page + 1);
		}
	}, [atLast, onPageChange, page]);
	// 所有页码共用一个处理函数，页码从按钮的 data-page 读取。
	const goToPage = useCallback(
		(event: { currentTarget: HTMLElement }) =>
			onPageChange(Number(event.currentTarget.dataset.page)),
		[onPageChange]
	);

	return (
		<Pagination aria-label={label} className="mx-0 w-auto justify-end">
			<PaginationContent>
				<PaginationItem>
					<PaginationPrevious aria-disabled={atFirst} onClick={goPrevious} />
				</PaginationItem>
				{pageItems(page, pages).map((item) => (
					<PaginationItem key={item}>
						{typeof item === "number" ? (
							<PaginationLink
								aria-label={`第 ${item} 页`}
								data-page={item}
								isActive={item === page}
								onClick={goToPage}
							>
								{item}
							</PaginationLink>
						) : (
							<PaginationEllipsis />
						)}
					</PaginationItem>
				))}
				<PaginationItem>
					<PaginationNext aria-disabled={atLast} onClick={goNext} />
				</PaginationItem>
			</PaginationContent>
		</Pagination>
	);
}

/**
 * 列表的分页：每页条数（可选）、上一页、页码和下一页。
 * 只有 1 页时不显示页码。结果不比最小的每页条数多时，也不显示每页条数。
 */
export function ListPagination({
	label,
	onPageChange,
	onPageSizeChange,
	page,
	pageSize,
	pageSizeOptions = [],
	total,
}: ListPaginationProps) {
	const pages = pageCount(total, pageSize);
	const showPageSize =
		onPageSizeChange !== undefined && total > Math.min(...pageSizeOptions);

	if (pages <= 1 && !showPageSize) {
		return null;
	}

	return (
		<div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
			{showPageSize ? (
				<PageSizeSelect
					onChange={onPageSizeChange}
					options={pageSizeOptions}
					value={pageSize}
				/>
			) : null}
			{pages > 1 ? (
				<PageLinks
					label={label}
					onPageChange={onPageChange}
					page={page}
					pages={pages}
				/>
			) : null}
		</div>
	);
}
