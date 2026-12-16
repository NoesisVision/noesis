import { IconSearch, IconX } from '@tabler/icons-react';
import {
  type KeyboardEvent,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  Ticked,
  TreeInactive,
  TreeNote,
  TreeToggling,
} from '#/features/design-docs/ui/model-tree/model-tree.tsx';
import {
  type SelectSource,
  useModelTree,
} from '#/features/design-docs/ui/model-tree/use-model-tree.ts';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { TextInput } from '#/shared/design-system/text-input.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { outlineOf } from '../design-doc-outline.ts';
import type { OutlineNode } from './model-tree/model-outline.ts';
import { Outline } from './outline.tsx';
import classes from './element-search.module.css';

const SHOWABLE = new Set([
  'module',
  'building_block',
  'behavior',
  'actor',
  'manual_process',
]);

const elementOf = (node: { path: string; elementId: string | null }) =>
  node.elementId ?? node.path;

export type ElementSearchProps = {
  document: DesignDocumentInput;
} & (
  | {
      isShown: (id: string) => Ticked;
      onShow: (id: string, shown: boolean) => void;
      onPick?: never;
      isOnDiagram?: never;
      listing?: never;
    }
  | {
      onPick: (id: string) => void;
      isOnDiagram?: (id: string) => boolean;
      listing?: Listing;
      isShown?: never;
      onShow?: never;
    }
);

export interface Listing {
  flat: boolean;
  onlyOnDiagram: boolean;
}

const AS_A_TREE: Listing = { flat: false, onlyOnDiagram: false };

const byName = new Intl.Collator(undefined, { sensitivity: 'base' });

export function ElementSearch({
  document,
  isShown,
  onShow,
  onPick,
  isOnDiagram,
  listing = AS_A_TREE,
}: ElementSearchProps) {
  const { flat } = listing;
  const only = listing.onlyOnDiagram && isOnDiagram !== undefined;
  const drawn = useCallback(
    (node: { kind: string; path: string; elementId: string | null }) =>
      SHOWABLE.has(node.kind) && isOnDiagram?.(elementOf(node)) === true,
    [isOnDiagram],
  );
  const nodes = useMemo(() => {
    const all = outlineOf(document).map((node) => ({
      ...node,
      change: 'unchanged' as const,
    }));
    if (flat) {
      const parentOf = new Map(all.map((node) => [node.path, node]));
      const nameOf = (node: (typeof all)[number]) => {
        const owner =
          node.kind === 'behavior' && node.parentPath !== null
            ? parentOf.get(node.parentPath)
            : undefined;
        return owner === undefined ? node.name : `${owner.name}.${node.name}`;
      };
      return all
        .filter((node) => SHOWABLE.has(node.kind) && (!only || drawn(node)))
        .map((node) => ({
          ...node,
          name: nameOf(node),
          parentPath: null,
          depth: 0,
        }))
        .toSorted((a, b) => byName.compare(a.name, b.name));
    }
    if (!only) return all;
    const byPath = new Map(all.map((node) => [node.path, node]));
    const kept = new Set<string>();
    for (const node of all) {
      if (!drawn(node)) continue;
      for (
        let at: (typeof all)[number] | undefined = node;
        at !== undefined && !kept.has(at.path);
        at = at.parentPath === null ? undefined : byPath.get(at.parentPath)
      )
        kept.add(at.path);
    }
    return all.filter(({ path }) => kept.has(path));
  }, [document, flat, only, drawn]);
  const inactive = useMemo<TreeInactive | undefined>(
    () =>
      only && !flat
        ? { is: (node) => !drawn(node), note: 'Not on the diagram' }
        : undefined,
    [only, flat, drawn],
  );
  const noted = useMemo<TreeNote | undefined>(
    () =>
      isOnDiagram === undefined || only
        ? undefined
        : {
            is: (node) =>
              SHOWABLE.has(node.kind) && isOnDiagram(elementOf(node)),
            note: 'On the diagram',
          },
    [isOnDiagram, only],
  );
  const [query, setQuery] = useState('');
  const tree = useRef<HTMLDivElement>(null);
  const toggling = useMemo<TreeToggling | undefined>(
    () =>
      isShown === undefined || onShow === undefined
        ? undefined
        : {
            isOn: (node) =>
              SHOWABLE.has(node.kind) ? isShown(elementOf(node)) : null,
            onToggle: (node) =>
              onShow(elementOf(node), isShown(elementOf(node)) !== true),
          },
    [isShown, onShow],
  );
  const intoTree = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    tree.current
      ?.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')
      ?.focus();
  };

  return (
    <Stack gap={0} flex={1} mih={0}>
      <Box p="sm" className={classes.box}>
        <TextInput
          size="sm"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          onKeyDown={intoTree}
          aria-label="Filter the model"
          data-autofocus
          placeholder="Filter the model by name or pattern"
          leftSection={<IconSearch size={16} stroke={1.6} aria-hidden />}
          rightSection={
            query === '' ? null : (
              <ActionIcon
                variant="subtle"
                size="sm"
                aria-label="Clear the filter"
                onClick={() => setQuery('')}
              >
                <IconX size={14} stroke={1.6} aria-hidden />
              </ActionIcon>
            )
          }
        />
      </Box>
      <Box ref={tree} px="xs" py={6} flex={1} className={classes.tree}>
        <SearchTree
          key={`${flat}-${only}`}
          nodes={nodes}
          query={query}
          onQuery={setQuery}
          onPick={onPick}
          empty={
            only
              ? 'Nothing is on the diagram yet.'
              : 'The model holds no elements.'
          }
          nothingFound={
            only
              ? 'Nothing on the diagram is called that.'
              : 'Nothing in the model is called that.'
          }
          toggling={toggling}
          inactive={inactive}
          noted={noted}
        />
      </Box>
    </Stack>
  );
}

function SearchTree({
  nodes,
  query,
  onQuery,
  onPick,
  empty,
  nothingFound,
  toggling,
  inactive,
  noted,
}: {
  nodes: readonly OutlineNode[];
  query: string;
  onQuery: (query: string) => void;
  onPick: ((id: string) => void) | undefined;
  empty: string;
  nothingFound: string;
  toggling: TreeToggling | undefined;
  inactive: TreeInactive | undefined;
  noted: TreeNote | undefined;
}) {
  const kinds = useMemo(
    () =>
      new Map(
        nodes.map((node) => [
          node.path,
          { kind: node.kind, id: elementOf(node) },
        ]),
      ),
    [nodes],
  );
  const onSelect = useCallback(
    (path: string, source: SelectSource) => {
      if (onPick === undefined || source !== 'tree') return;
      const row = kinds.get(path);
      if (row !== undefined && SHOWABLE.has(row.kind)) onPick(row.id);
    },
    [onPick, kinds],
  );
  const controller = useModelTree(nodes, {
    selected: null,
    onSelect,
    query,
    onQuery,
    opensAtTop: false,
  });

  return (
    <Outline
      controller={controller}
      label="The model"
      empty={empty}
      nothingFound={nothingFound}
      toggling={toggling}
      inactive={inactive}
      noted={noted}
    />
  );
}
