import { type RefObject, useCallback, useEffect, useRef } from 'react';
import type { OutlineNode } from './model-outline.ts';
import { revealRow } from './reveal-row.ts';
import {
  type ModelTreeController,
  type ModelTreeState,
  type SelectSource,
  useModelTree,
} from './use-model-tree.ts';

export interface Following {
  readonly onArrive?: (path: string) => void;
  readonly followsOpening?: boolean;
}

export function useFollowingTree(
  nodes: readonly OutlineNode[],
  state: ModelTreeState,
  { onArrive, followsOpening = true }: Following = {},
): {
  controller: ModelTreeController;
  outlineRef: RefObject<HTMLDivElement | null>;
} {
  const { selected: addressed, onSelect } = state;
  const outlineRef = useRef<HTMLDivElement>(null);
  const picked = useRef<string | null>(null);
  const onTreeSelect = useCallback(
    (path: string, source: SelectSource) => {
      if (source === 'tree') picked.current = path;
      if (source === 'init' && !followsOpening) return;
      onSelect(path, source);
    },
    [onSelect, followsOpening],
  );
  const controller = useModelTree(nodes, { ...state, onSelect: onTreeSelect });
  const at = controller.selected;
  const opening = useRef(!followsOpening && at !== addressed ? at : null);
  useEffect(() => {
    const own = picked.current === at;
    picked.current = null;
    if (at === null || at === opening.current) return;
    opening.current = null;
    const cancel = own
      ? undefined
      : revealRow(outlineRef.current, at, onArrive ? 'instant' : undefined);
    onArrive?.(at);
    return cancel;
  }, [at, onArrive]);

  const { select: selectRow } = controller;
  const select = useCallback(
    (path: string, source: SelectSource) => {
      if (source !== 'tree' || path !== at) return selectRow(path, source);
      onArrive?.(path);
      if (path !== addressed) onSelect(path, source);
    },
    [selectRow, at, addressed, onArrive, onSelect],
  );

  return { controller: { ...controller, select }, outlineRef };
}
