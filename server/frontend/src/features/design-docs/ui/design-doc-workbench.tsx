import { useEffect, useMemo, useRef } from 'react';
import type { OutlineNode } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import type { TreeMoving } from '#/features/design-docs/ui/model-tree/model-tree.tsx';
import { expansionMemory } from '#/features/design-docs/ui/model-tree/outline-memory.ts';
import {
  type OutlineScope,
  publicOutline,
} from '#/features/design-docs/ui/model-tree/outline-scope.ts';
import { useFollowingTree } from '#/features/design-docs/ui/model-tree/use-following-tree.ts';
import { useLocalStorage } from '#/shared/design-system/hooks.ts';
import { Text } from '#/shared/design-system/text.tsx';
import {
  canMove,
  moveDestinationsOf,
  type UnitRef,
} from '../design-doc-edit.ts';
import type { DesignDocDetail } from '../design-docs.api.ts';
import { Columns } from './columns.tsx';
import { ElementDetail } from './element-details/element-detail.tsx';
import { OutlineSearchBox } from './outline-search-box.tsx';
import { Outline } from './outline.tsx';
import { useUnitEditing } from './unit-editor/unit-editing.ts';
import type { ViewPlace } from './view-place.ts';

export function DesignDocWorkbench({
  detail,
  selected: addressed,
  query,
  onSelect,
  onQuery,
}: {
  detail: DesignDocDetail;
} & ViewPlace) {
  const { document: doc, outline } = detail;
  const [scope, setScope] = useLocalStorage<OutlineScope>({
    key: 'noesis.designDocs.modelScope',
    defaultValue: 'all',
    getInitialValueInEffect: false,
  });
  const shown = useMemo(
    () => (scope === 'public' ? publicOutline(outline, doc) : outline),
    [scope, outline, doc],
  );
  const memory = useMemo(
    () => expansionMemory(`noesis.designDocs.${detail.document.id}.expanded`),
    [detail.document.id],
  );
  const { controller, outlineRef } = useFollowingTree(shown, {
    selected: addressed,
    onSelect,
    query,
    onQuery,
    memory,
  });
  const { expandAll } = controller;
  const openedFor = useRef<OutlineScope>('all');
  useEffect(() => {
    if (openedFor.current === scope) return;
    openedFor.current = scope;
    if (scope === 'public') expandAll();
  }, [scope, expandAll]);
  const selected = controller.selectedNode;
  const { tree } = controller;
  const selectedPath = useMemo(
    () =>
      selected === null
        ? []
        : tree
            .ancestryOf(selected.path)
            .map((path) => tree.byPath.get(path))
            .filter((node) => node !== undefined),
    [tree, selected],
  );

  const moving = useTreeMoving();

  return (
    <Columns
      search={
        <OutlineSearchBox
          controller={controller}
          scope={{ value: scope, onChange: setScope }}
        />
      }
      outline={<Outline controller={controller} moving={moving} />}
      outlineRef={outlineRef}
      detailFrames={selected !== null}
      detail={
        selected === null ? (
          <Text c="dimmed">Choose an element to read it.</Text>
        ) : (
          <ElementDetail
            node={selected}
            path={selectedPath}
            document={doc}
            onSelect={(path) => controller.select(path, 'detail')}
            tree={controller.tree}
          />
        )
      }
    />
  );
}

function useTreeMoving(): TreeMoving | undefined {
  const editing = useUnitEditing();
  return useMemo(() => {
    if (editing === null) return undefined;
    const { document: doc, move } = editing;
    const refOf = (node: OutlineNode): UnitRef | null =>
      node.elementId !== null &&
      (node.kind === 'module' ||
        node.kind === 'building_block' ||
        node.kind === 'behavior')
        ? { kind: node.kind, id: node.elementId }
        : null;
    return {
      canMove: (node) => {
        const ref = refOf(node);
        return ref !== null && canMove(doc, ref);
      },
      canDrop: (node, onto) => {
        const ref = refOf(node);
        return (
          ref !== null &&
          onto.elementId !== null &&
          moveDestinationsOf(doc, ref).includes(onto.elementId)
        );
      },
      onDrop: (node, onto) => {
        const ref = refOf(node);
        if (ref !== null) move(ref, onto.elementId);
      },
    };
  }, [editing]);
}
