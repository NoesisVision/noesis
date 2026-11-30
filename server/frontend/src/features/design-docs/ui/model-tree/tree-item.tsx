import {
  type DragEvent,
  type KeyboardEvent,
  memo,
  type MouseEvent,
} from 'react';
import { Checkbox } from '#/shared/design-system/checkbox.tsx';
import { Chevron } from '#/shared/ui/tree/chevron.tsx';
import { ChangeMark } from './change-mark.tsx';
import { DiagramMark } from './diagram-mark.tsx';
import { KindIcon } from './kind-icon.tsx';
import { MatchedText } from './matched-text.tsx';
import type { OutlineNode } from './model-outline.ts';
import { focusEdge, focusParent, focusSibling } from './row-focus.ts';
import { useTreeActions, useTreeState } from './tree-store.ts';
import treeClasses from '#/shared/ui/tree/tree.module.css';
import classes from './model-tree.module.css';

/*
 * One row of the tree and, when it is open, everything under it.
 *
 * A click reads the row; a double click, or a click on the chevron beside the
 * name, opens or shuts it. One tab stop per row either way, and the arrow
 * keys do what the tree pattern says they do. A row that puts its element in
 * or takes it out of a view is checked while it is in — its box ticked, or
 * struck through with a dash while only part of it is: the box flips it,
 * and so do Enter and Space, in place of reading the row.
 */

export interface TreeItemProps {
  node: OutlineNode;
}

/*
 * Given nothing but its node, so that a row renders again only when what it
 * reads of the tree's state has changed, never because the tree around it
 * did.
 */
export const TreeItem = memo(function TreeItem({ node }: TreeItemProps) {
  const path = node.path;
  const {
    select,
    toggle,
    expand,
    collapse,
    dragStart,
    dragOver,
    drop,
    dragEnd,
    flip,
  } = useTreeActions();
  const children = useTreeState((s) => s.childrenOf(path));
  const hasChildren = children.length > 0;
  const expanded = useTreeState((s) => hasChildren && s.isExpanded(path));
  const selected = useTreeState((s) => s.selected === path);
  const inPath = useTreeState((s) => s.ancestry.has(path));
  const focusable = useTreeState((s) => s.focusPath === path);
  const context = useTreeState(
    (s) => s.matched !== null && !s.matched.has(path),
  );
  const tokens = useTreeState((s) => s.tokens);
  const rowId = useTreeState((s) => s.rowIds.get(path));
  const colour = useTreeState((s) => s.colours[node.change]);
  const draggable = useTreeState((s) => s.canDrag(path));
  const dropTarget = useTreeState((s) => s.dropPath === path);
  const on = useTreeState((s) => s.toggledOn(path));
  const inactive = useTreeState((s) => s.isInactive(path));
  const inactiveNote = useTreeState((s) => s.inactiveNote);
  const noted = useTreeState((s) => s.isNoted(path));
  const note = useTreeState((s) => s.note);

  /*
   * A row is dragged by its own line and dropped on another's; the item
   * around it holds its subtree, which every event inside would reach.
   */
  const onDragStart = (event: DragEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    event.dataTransfer.effectAllowed = 'move';
    // Some browsers start no drag without data.
    event.dataTransfer.setData('text/plain', node.name);
    dragStart(path);
  };
  const onDragOver = (event: DragEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    if (!dragOver(path)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  };
  const onDrop = (event: DragEvent<HTMLSpanElement>) => {
    event.preventDefault();
    event.stopPropagation();
    drop(path);
  };

  // A pointer event lands on every row it is inside; only the innermost
  // meant it.
  const onClick = (event: MouseEvent<HTMLLIElement>) => {
    event.stopPropagation();
    // A row not to be picked opens or shuts instead, to reach what is under it.
    if (inactive) return toggle(node.path);
    // A row with a tick is clicked to put its element in or out, as the
    // tick itself is: the whole row is the target.
    if (on !== null) return flip(node.path);
    select(node.path, 'tree');
  };

  const onDoubleClick = (event: MouseEvent<HTMLLIElement>) => {
    event.stopPropagation();
    toggle(node.path);
  };

  /* The tick only flips the element; the row stays as it is. */
  const onFlipClick = (event: MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    flip(node.path);
  };

  /* The chevron only opens and shuts; reading is the row's own job. */
  const onChevronClick = (event: MouseEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    toggle(node.path);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLLIElement>) => {
    const row = event.currentTarget;
    const handled = () => {
      event.preventDefault();
      event.stopPropagation();
    };

    switch (event.key) {
      case 'ArrowDown':
        handled();
        return focusSibling(row, 1);
      case 'ArrowUp':
        handled();
        return focusSibling(row, -1);
      case 'ArrowRight':
        handled();
        if (hasChildren && !expanded) return expand(node.path);
        if (expanded) return focusSibling(row, 1);
        return;
      case 'ArrowLeft':
        handled();
        if (expanded) return collapse(node.path);
        return focusParent(row);
      case 'Home':
        handled();
        return focusEdge(row, 'first');
      case 'End':
        handled();
        return focusEdge(row, 'last');
      case 'Enter':
      case ' ':
        handled();
        if (inactive) return toggle(node.path);
        return on === null ? select(node.path, 'tree') : flip(node.path);
      default:
    }
  };

  return (
    <li
      role="treeitem"
      aria-level={node.depth + 1}
      aria-selected={selected}
      aria-expanded={hasChildren ? expanded : undefined}
      aria-checked={on ?? undefined}
      aria-labelledby={rowId}
      tabIndex={focusable ? 0 : -1}
      data-path={node.path}
      data-depth={node.depth}
      data-kind={node.kind}
      data-change={node.change}
      data-inactive={inactive || undefined}
      aria-disabled={inactive || undefined}
      data-selected={selected || undefined}
      data-ancestor={(!selected && inPath) || undefined}
      data-context={context || undefined}
      className={`${treeClasses.item} ${classes.item}`}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
    >
      {/* The one line of the row: what the tree scrolls to, never the item
          around it, which holds everything below it as well. */}
      <span
        id={rowId}
        data-row
        data-drop-target={dropTarget || undefined}
        className={`${treeClasses.row} ${classes.row}`}
        draggable={draggable || undefined}
        onDragStart={draggable ? onDragStart : undefined}
        onDragEnd={draggable ? dragEnd : undefined}
        onDragOver={onDragOver}
        onDrop={onDrop}
      >
        <Chevron
          opens={hasChildren}
          expanded={expanded}
          onToggle={onChevronClick}
        />
        {on !== null && (
          // Out of the tab order and the accessibility tree: the row is one
          // stop, checked or not, and Enter or Space on it does the same.
          <Checkbox.Indicator
            size="xs"
            checked={on === true}
            indeterminate={on === 'mixed'}
            aria-hidden
            className={classes.tick}
            onClick={onFlipClick}
          />
        )}
        <ChangeMark change={node.change} color={colour}>
          <KindIcon kind={node.kind} pattern={node.pattern} />
        </ChangeMark>
        <MatchedText className={classes.name} tokens={tokens}>
          {node.name}
        </MatchedText>
        <span className={classes.trailing}>
          {inactive && inactiveNote !== '' && (
            <span className={classes.inactiveNote}>{inactiveNote}</span>
          )}
          {!inactive && noted && note !== '' && (
            <span className={classes.inactiveNote}>{note}</span>
          )}
          {node.hasDiagram && <DiagramMark />}
        </span>
      </span>
      {expanded && (
        <ul
          // The tree pattern owns its subtrees through this role; none of the
          // tags the rule suggests is a tree, and any of them would break the
          // relation a reader navigates by.
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="group"
          className={treeClasses.group}
          data-in-path={inPath || undefined}
        >
          {children.map((child) => (
            <TreeItem key={child.path} node={child} />
          ))}
        </ul>
      )}
    </li>
  );
});
