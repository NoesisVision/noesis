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

/** The rows that stand for an element of a view; a group only opens and shuts. */
const SHOWABLE = new Set([
  'module',
  'building_block',
  'behavior',
  'actor',
  'manual_process',
]);

/** The element a row stands for: a manual process is a row under each actor that performs it. */
const elementOf = (node: { path: string; elementId: string | null }) =>
  node.elementId ?? node.path;

/**
 * A model's tree, its modules down to their building blocks and behaviors,
 * narrowed by what is typed in the box above it: names and patterns, each
 * match with the line of modules down to it. Arrow Down from the box steps
 * into the tree; the box is what takes the focus when a dialog round it
 * opens. For a model read as it stands, so nothing in it is a change.
 *
 * Read one of two ways. Ticking: each element's row starts with a tick box
 * saying how much of it the view draws — ticked for all of it, a dash for
 * only part, empty for none; a click on the row or its box, or Enter or
 * Space on the row, puts it in or takes it out. Picking: no boxes, and a click on an element's row, or Enter on
 * it, picks that element; a group's row only opens and shuts. A search
 * that picks can list its rows flat, by name, and only what the view draws.
 */
export type ElementSearchProps = {
  document: DesignDocumentInput;
} & (
  | {
      /** How much of an element the view draws now: all, none, or — `mixed` — only part. */
      isShown: (id: string) => Ticked;
      /** Adds the element to the view — more of it, when only part is in — or removes it. */
      onShow: (id: string, shown: boolean) => void;
      onPick?: never;
      isOnDiagram?: never;
      listing?: never;
    }
  | {
      /** The element a row stands for, clicked. */
      onPick: (id: string) => void;
      /**
       * Whether the view draws an element already, for a search that finds
       * it there: one that is keeps its row, says so, and is picked as any
       * other.
       */
      isOnDiagram?: (id: string) => boolean;
      /** How the rows are listed; the model's tree, all of it, by default. */
      listing?: Listing;
      isShown?: never;
      onShow?: never;
    }
);

/** How a search that picks lists its rows. */
export interface Listing {
  /**
   * The elements alone, one under another, by name: no modules round them,
   * a behavior named with its block's name (`Order.place`).
   */
  flat: boolean;
  /** Only what the view draws (`isOnDiagram`); in a tree, with the way down to it. */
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
      // Each element once — a manual process is a row under every actor
      // that performs it — at the top, by name. A behavior, with nothing
      // round it to say whose it is, is named with its block's name before
      // its own, and found by either.
      const parentOf = new Map(all.map((node) => [node.path, node]));
      const nameOf = (node: (typeof all)[number]) => {
        const owner =
          node.kind === 'behavior' && node.parentPath !== null
            ? parentOf.get(node.parentPath)
            : undefined;
        return owner === undefined ? node.name : `${owner.name}.${node.name}`;
      };
      const seen = new Set<string>();
      return all
        .filter((node) => {
          if (!SHOWABLE.has(node.kind) || (only && !drawn(node))) return false;
          const id = elementOf(node);
          if (seen.has(id)) return false;
          seen.add(id);
          return true;
        })
        .map((node) => ({
          ...node,
          name: nameOf(node),
          parentPath: null,
          depth: 0,
        }))
        .toSorted((a, b) => byName.compare(a.name, b.name));
    }
    if (!only) return all;
    // What is drawn, with the line of rows down to it.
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
  // Listing only what is drawn, a row on the way down to it that is not is
  // there to be opened, not picked.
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
          // Where a focus trap opening round it puts the focus first.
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
          // Opened as a tree opens, afresh, when the rows are listed another
          // way: a tree that came after a list would show only its top row.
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

/** The rows themselves, as one listing of them opens. */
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
    // Nothing is read here: a row is put in or taken out, or picked.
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
