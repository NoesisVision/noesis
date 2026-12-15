import { IconLayoutSidebarLeftExpand, IconSearch } from '@tabler/icons-react';
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { flushSync } from 'react-dom';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import {
  useLocalStorage,
  useMediaQuery,
} from '#/shared/design-system/hooks.ts';
import { Splitter } from '#/shared/design-system/splitter.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import {
  isTreeShortcut,
  TREE_SHORTCUT,
  type TreeFold,
  TreeFoldContext,
} from './tree-fold.tsx';
import classes from './columns.module.css';

const COLUMNS_KEY = 'noesis.designDocs.columns';
const TREE_HIDDEN_KEY = 'noesis.designDocs.treeHidden';
const DEFAULT_COLUMNS = [38, 62];
const WIDE = '(min-width: 62em)';

export const PANE_FRAME = classes.pane;

export const useWideColumns = () => useMediaQuery(WIDE, true);

function toShares(stored: string | undefined, defaults: number[]): number[] {
  try {
    const parsed: unknown = stored === undefined ? null : JSON.parse(stored);
    const valid =
      Array.isArray(parsed) &&
      parsed.length === defaults.length &&
      parsed.every(
        (share) => typeof share === 'number' && share > 0 && share < 100,
      );
    if (valid) return parsed as number[];
  } catch {}
  return defaults;
}

export function useStoredShares(key: string, defaults: number[]) {
  return useLocalStorage<number[]>({
    key,
    defaultValue: defaults,
    deserialize: (stored) => toShares(stored, defaults),
    getInitialValueInEffect: false,
  });
}

export function Columns({
  search,
  outline,
  outlineRef,
  below,
  detail,
  detailFills = false,
  detailFrames = false,
}: {
  search: ReactNode;
  outline: ReactNode;
  outlineRef: RefObject<HTMLDivElement | null>;
  below?: ReactNode;
  detail: ReactNode;
  detailFills?: boolean;
  detailFrames?: boolean;
}) {
  const wide = useWideColumns();
  const [columns, setColumns] = useStoredShares(COLUMNS_KEY, DEFAULT_COLUMNS);
  const [hidden, storeHidden] = useLocalStorage<boolean>({
    key: TREE_HIDDEN_KEY,
    defaultValue: false,
    getInitialValueInEffect: false,
  });
  const setHidden = useCallback(
    (next: boolean | ((was: boolean) => boolean)) => {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (document.startViewTransition === undefined || still.matches) {
        storeHidden(next);
        return;
      }
      document.startViewTransition(() => {
        flushSync(() => storeHidden(next));
      });
    },
    [storeHidden],
  );
  const searchRef = useRef<HTMLInputElement>(null);
  const searchOnOpen = useRef(false);
  const fold = useMemo<TreeFold>(
    () => ({
      hide: () => setHidden(true),
      searchRef,
      shortcut: TREE_SHORTCUT,
    }),
    [setHidden],
  );
  const treeHidden = wide && hidden;

  useEffect(() => {
    if (!wide) return;
    const onKey = (event: KeyboardEvent) => {
      if (!isTreeShortcut(event)) return;
      event.preventDefault();
      setHidden((was) => !was);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [wide, setHidden]);
  useEffect(() => {
    if (treeHidden || !searchOnOpen.current) return;
    searchOnOpen.current = false;
    searchRef.current?.focus();
  }, [treeHidden]);

  const outlinePane = (
    <>
      <Box className={classes.searchBar}>
        <TreeFoldContext value={wide ? fold : null}>{search}</TreeFoldContext>
      </Box>
      <Box className={classes.outlineBody} ref={outlineRef}>
        {outline}
      </Box>
      {below !== undefined && <Box className={classes.below}>{below}</Box>}
    </>
  );
  const detailPane = (
    <Box className={detailFills ? classes.paneFill : classes.paneBody}>
      {detail}
    </Box>
  );

  if (!wide) {
    return (
      <Stack gap="md" className={classes.stacked}>
        <Box className={classes.pane} data-outline>
          {outlinePane}
        </Box>
        <Box className={classes.pane}>{detailPane}</Box>
      </Stack>
    );
  }

  if (treeHidden) {
    return (
      <div className={classes.columns} data-folded>
        <Box className={classes.rail}>
          <Tooltip
            label={`Show tree ${TREE_SHORTCUT}`}
            position="right"
            openDelay={300}
          >
            <ActionIcon
              variant="subtle"
              color="gray"
              size="input-sm"
              aria-label="Show the tree"
              aria-keyshortcuts="Meta+Backslash Control+Backslash"
              onClick={() => setHidden(false)}
            >
              <IconLayoutSidebarLeftExpand size={18} stroke={1.6} aria-hidden />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="Search" position="right" openDelay={300}>
            <ActionIcon
              variant="subtle"
              color="gray"
              size="input-sm"
              aria-label="Search the outline"
              onClick={() => {
                searchOnOpen.current = true;
                setHidden(false);
              }}
            >
              <IconSearch size={18} stroke={1.6} aria-hidden />
            </ActionIcon>
          </Tooltip>
        </Box>
        <Box
          className={classes.pane}
          data-wide
          data-bare={detailFrames || undefined}
        >
          {detailPane}
        </Box>
      </div>
    );
  }

  return (
    <Splitter
      className={classes.columns}
      attributes={{ handle: { 'aria-label': 'Resize the columns' } }}
      sizes={columns}
      onSizeChange={(sizes) => setColumns(sizes.map(Number))}
    >
      <Splitter.Pane
        defaultSize={columns[0] ?? DEFAULT_COLUMNS[0]!}
        min="16rem"
        className={classes.pane}
        data-outline
      >
        {outlinePane}
      </Splitter.Pane>
      <Splitter.Pane
        defaultSize={columns[1] ?? DEFAULT_COLUMNS[1]!}
        min="20rem"
        className={classes.pane}
        data-bare={detailFrames || undefined}
      >
        {detailPane}
      </Splitter.Pane>
    </Splitter>
  );
}
