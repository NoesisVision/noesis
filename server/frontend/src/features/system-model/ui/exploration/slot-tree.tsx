import { type KeyboardEvent, useState } from 'react';
import { Chevron } from '#/shared/ui/tree/chevron.tsx';
import {
  type ModelSlots,
  relationsOfType,
  type WalkStep,
  walkKeyOf,
} from '../../system-model-exploration.ts';
import {
  type Elements,
  opens,
  relatesToAnything,
  slotLabelOf,
  slotNameOf,
  TypeWords,
} from './slot-words.tsx';
import treeClasses from '#/shared/ui/tree/tree.module.css';
import classes from './slot-tree.module.css';

const toggled = (open: ReadonlySet<string>, key: string) => {
  const next = new Set(open);
  if (next.has(key)) {
    for (const each of open) if (each.startsWith(key)) next.delete(each);
  } else next.add(key);
  return next;
};

export function SlotTree({
  root,
  slots,
  elements,
}: {
  root: WalkStep;
  slots: ModelSlots;
  elements: Elements;
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [shut, setShut] = useState<ReadonlySet<string>>(() => new Set());

  return (
    <div className={classes.area}>
      <ul
        role="tree"
        className={`${treeClasses.tree} ${classes.tree}`}
        aria-label={`What ${root.typeName} relates to`}
      >
        <Branch
          trail={[root]}
          slots={slots}
          elements={elements}
          open={open}
          shut={shut}
          onToggle={(key) => setOpen((was) => toggled(was, key))}
          onShut={(key) => setShut((was) => toggled(was, key))}
          first
        />
      </ul>
    </div>
  );
}

function onTreeKey(event: KeyboardEvent<HTMLLIElement>) {
  const item = event.currentTarget;
  if (event.target !== item) return;
  const items = [
    ...(item
      .closest('[role="tree"]')
      ?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? []),
  ];
  const at = items.indexOf(item);
  const expanded = item.getAttribute('aria-expanded');
  if (event.key === 'ArrowDown') items[at + 1]?.focus();
  else if (event.key === 'ArrowUp') items[at - 1]?.focus();
  else if (
    (event.key === 'ArrowRight' && expanded === 'false') ||
    (event.key === 'ArrowLeft' && expanded === 'true') ||
    ((event.key === 'Enter' || event.key === ' ') && expanded !== null)
  )
    item.click();
  else if (event.key === 'ArrowLeft')
    item.parentElement?.closest<HTMLElement>('[role="treeitem"]')?.focus();
  else return;
  event.preventDefault();
}

function Branch({
  trail,
  slots,
  elements,
  open,
  shut,
  onToggle,
  onShut,
  first = false,
}: {
  trail: readonly WalkStep[];
  slots: ModelSlots;
  elements: Elements;
  open: ReadonlySet<string>;
  shut: ReadonlySet<string>;
  onToggle: (key: string) => void;
  onShut: (key: string) => void;
  first?: boolean;
}) {
  const relations = relationsOfType(slots, trail.at(-1)!.type);
  const through = new Set(trail.map(({ type }) => type));
  const here = walkKeyOf(trail, trail.length - 1);
  if (!relatesToAnything(relations))
    return (
      <li role="none" className={`${treeClasses.item} ${classes.nothing}`}>
        nothing inside
      </li>
    );
  const groups = (
    [
      ['state', relations.state],
      ['input', relations.input],
      ['output', relations.output],
    ] as const
  ).filter(([, rows]) => rows.length > 0);
  return groups.map(([relation, rows], index) => {
    const groupKey = `${here} #${relation}`;
    const groupOpen = !shut.has(groupKey);
    return (
      <li
        key={relation}
        role="treeitem"
        tabIndex={first && index === 0 ? 0 : -1}
        aria-expanded={groupOpen}
        aria-label={`${relation}, ${rows.length}`}
        className={treeClasses.item}
        data-relation={relation}
        onClick={(event) => {
          event.stopPropagation();
          onShut(groupKey);
        }}
        onKeyDown={onTreeKey}
      >
        <span className={`${treeClasses.row} ${classes.treeHead}`}>
          <Chevron opens expanded={groupOpen} onToggle={() => {}} />
          {relation}
        </span>
        {groupOpen && (
          <ul
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="group"
            className={treeClasses.group}
          >
            {(rows as readonly WalkStep[]).map((row) => {
              const next = [...trail, row];
              const key = walkKeyOf(next, next.length - 1);
              const leads = opens(row, elements);
              const round = leads && through.has(row.type);
              const isOpen = leads && open.has(key);
              return (
                <li
                  key={key}
                  role="treeitem"
                  tabIndex={-1}
                  aria-expanded={leads ? isOpen : undefined}
                  aria-label={slotLabelOf(row, round)}
                  className={treeClasses.item}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (leads) onToggle(key);
                  }}
                  onKeyDown={onTreeKey}
                >
                  <span
                    className={treeClasses.row}
                    data-leaf={leads ? undefined : true}
                  >
                    <Chevron
                      opens={leads}
                      expanded={isOpen}
                      onToggle={() => {}}
                    />
                    <span className={classes.treeName}>{slotNameOf(row)}</span>
                    {round && (
                      <span className={classes.round} aria-hidden>
                        ↺
                      </span>
                    )}
                    <span className={classes.treeType}>
                      <TypeWords step={row} />
                    </span>
                  </span>
                  {isOpen && (
                    <ul
                      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                      role="group"
                      className={treeClasses.group}
                    >
                      <Branch
                        trail={next}
                        slots={slots}
                        elements={elements}
                        open={open}
                        shut={shut}
                        onToggle={onToggle}
                        onShut={onShut}
                      />
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </li>
    );
  });
}
