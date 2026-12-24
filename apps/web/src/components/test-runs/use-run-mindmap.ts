import type { MindElixirData, MindElixirInstance, NodeObj } from "mind-elixir";
import MindElixir from "mind-elixir";
import { type RefObject, useEffect, useRef, useState } from "react";

import { bindMindmapKeyGuard } from "@/components/mindmap/mindmap-key-guard";
import { findTopic } from "@/components/mindmap/mindmap-node-utils";
import { bindMindmapPan } from "@/components/mindmap/mindmap-pan";
import { MINDMAP_THEME } from "@/components/mindmap/mindmap-theme";
import { keepExpandedNodes } from "@/components/test-runs/run-mindmap-data";

// biome-ignore lint/suspicious/noEmptyBlockStatements: 没有创建脑图时不需要清理
const noop = () => {};

const DIRECTION_RIGHT = 1;
const CANVAS_LABEL = "测试任务脑图";

function createReadOnlyMind(
	el: HTMLDivElement,
	data: MindElixirData
): MindElixirInstance {
	const mind = new MindElixir({
		allowUndo: false,
		contextMenu: false,
		direction: DIRECTION_RIGHT,
		editable: false,
		el,
		theme: MINDMAP_THEME,
		toolBar: false,
	});
	mind.init(data);
	mind.container.setAttribute("role", "application");
	mind.container.setAttribute("aria-label", CANVAS_LABEL);
	return mind;
}

function bindSelection(
	mind: MindElixirInstance,
	onSelect: (nodeId: string | null) => void
): () => void {
	const select = (nodes: NodeObj[]) => onSelect(nodes.at(-1)?.id ?? null);
	const unselect = () => onSelect(mind.currentNodes.at(-1)?.nodeObj.id ?? null);
	mind.bus.addListener("selectNodes", select);
	mind.bus.addListener("unselectNodes", unselect);
	return () => {
		mind.bus.removeListener("selectNodes", select);
		mind.bus.removeListener("unselectNodes", unselect);
	};
}

function redraw(mind: MindElixirInstance, data: MindElixirData): void {
	const selectedId = mind.currentNodes.at(-1)?.nodeObj.id;
	keepExpandedNodes(mind.nodeData, data.nodeData);
	mind.nodeData = data.nodeData;
	mind.refresh();
	const topic = selectedId === undefined ? null : findTopic(mind, selectedId);
	if (topic !== null) {
		mind.selectNode(topic);
	}
}

/** 只读的脑图画布：可以选中、展开、缩放和平移，不能修改节点。数据改变时重画。 */
export function useRunMindmap(
	containerRef: RefObject<HTMLDivElement | null>,
	data: MindElixirData,
	onSelect: (nodeId: string | null) => void
): MindElixirInstance | null {
	const [mind, setMind] = useState<MindElixirInstance | null>(null);
	const drawnRef = useRef(data);

	useEffect(() => {
		const el = containerRef.current;
		if (el === null) {
			return noop;
		}
		const created = createReadOnlyMind(el, drawnRef.current);
		const cleanups = [
			bindMindmapPan(el, created),
			bindMindmapKeyGuard(el),
			bindSelection(created, onSelect),
		];
		setMind(created);
		return () => {
			setMind(null);
			for (const cleanup of cleanups) {
				cleanup();
			}
			created.destroy();
		};
	}, [containerRef, onSelect]);

	useEffect(() => {
		if (mind !== null && drawnRef.current !== data) {
			drawnRef.current = data;
			redraw(mind, data);
		}
	}, [data, mind]);

	return mind;
}
