import { buttonVariants } from "@automationstack/ui/components/button";
import { cn } from "@automationstack/ui/lib/utils";
import { Fragment, type ReactElement, type ReactNode } from "react";

import { CaseLinkNode } from "@/components/cases/case-link-node";
import { ImageNode } from "@/components/cases/image-node";
import type { MarkdownInline } from "@/components/cases/markdown-inline";

export type MarkdownImageUrls = ReadonlyMap<string, string | null>;

interface InlineNodesProps {
	imageUrls: MarkdownImageUrls | undefined;
	nodes: readonly MarkdownInline[];
}

function ExternalLink({ children, url }: { children: ReactNode; url: string }) {
	return (
		<a
			className={cn(
				buttonVariants({ size: "inline", variant: "link" }),
				"underline underline-offset-2"
			)}
			href={url}
			rel="noopener"
			target="_blank"
		>
			{children}
		</a>
	);
}

function renderInline(
	node: MarkdownInline,
	imageUrls: MarkdownImageUrls | undefined
): ReactElement | string {
	switch (node.kind) {
		case "text":
			return node.text;
		case "code":
			return (
				<code className="rounded-sm bg-muted px-1 py-0.5 font-mono text-xs">
					{node.text}
				</code>
			);
		case "emphasis":
			return (
				<em>
					<InlineNodes imageUrls={imageUrls} nodes={node.children} />
				</em>
			);
		case "strong":
			return (
				<strong className="font-semibold">
					<InlineNodes imageUrls={imageUrls} nodes={node.children} />
				</strong>
			);
		case "caseLink":
			return <CaseLinkNode caseId={node.caseId} label={node.label} />;
		case "image":
			return (
				<ImageNode
					attachmentId={node.attachmentId}
					imageUrls={imageUrls}
					pending={node.pending}
				/>
			);
		default:
			return (
				<ExternalLink url={node.url}>
					<InlineNodes imageUrls={imageUrls} nodes={node.children} />
				</ExternalLink>
			);
	}
}

export function InlineNodes({
	imageUrls,
	nodes,
}: InlineNodesProps): ReactElement {
	return (
		<>
			{nodes.map((node) => (
				<Fragment key={node.from}>{renderInline(node, imageUrls)}</Fragment>
			))}
		</>
	);
}
