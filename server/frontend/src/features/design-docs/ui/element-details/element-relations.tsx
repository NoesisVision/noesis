import { useState } from 'react';
import { KindIcon } from '#/features/design-docs/ui/model-tree/kind-icon.tsx';
import type { OutlineNode } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import type { OutlineTree } from '#/features/design-docs/ui/model-tree/outline-tree.ts';
import { Anchor } from '#/shared/design-system/anchor.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { QualifiedName, shortName } from '#/shared/ui/qualified-name.tsx';
import type { ChangeListItem } from './change-list-items.ts';
import { useElementNavigation } from './element-navigation.ts';
import { ElementTooltip } from './element-tooltip.tsx';
import classes from './element-relations.module.css';

const NAMED = 8;

interface Related {
  item: ChangeListItem;
  node: OutlineNode | undefined;
}

export function ElementRelations({
  relations,
  tree,
  flush = false,
}: {
  relations: { label: string; items: ChangeListItem[] }[];
  tree: OutlineTree;
  flush?: boolean;
}) {
  if (relations.every(({ items }) => items.length === 0)) return null;
  const relate = (items: ChangeListItem[]): Related[] =>
    [...items]
      .sort((a, b) =>
        shortName(a.label).type.localeCompare(shortName(b.label).type),
      )
      .map((item) => ({
        item,
        node: item.path === null ? undefined : tree.byPath.get(item.path),
      }));
  return (
    <div className={classes.relations} data-flush={flush || undefined}>
      <dl className={classes.list}>
        {relations.map(({ label, items }) => (
          <Relation key={label} label={label} related={relate(items)} />
        ))}
      </dl>
    </div>
  );
}

function Relation({ label, related }: { label: string; related: Related[] }) {
  const [open, setOpen] = useState(false);
  if (related.length === 0) return null;
  return (
    <div className={classes.relation}>
      <dt className={classes.label}>
        <Text span size="sm" c="dimmed">
          {label}
        </Text>{' '}
        <Text span size="sm" c="dimmed" fw={600}>
          {related.length}
        </Text>
      </dt>
      <dd className={classes.types}>
        <ul className={classes.links}>
          {(open ? related : related.slice(0, NAMED)).map(({ item, node }) => (
            <li key={`${item.change}:${item.label}`} className={classes.link}>
              {node !== undefined && (
                <KindIcon kind={node.kind} pattern={node.pattern} size={14} />
              )}
              <TypeLink item={item} />
            </li>
          ))}
          {related.length > NAMED && (
            <li className={classes.link}>
              <Anchor
                component="button"
                size="sm"
                c="dimmed"
                onClick={() => setOpen(!open)}
              >
                {open ? 'Show less' : `+${related.length - NAMED} more`}
              </Anchor>
            </li>
          )}
        </ul>
      </dd>
    </div>
  );
}

function TypeLink({ item }: { item: ChangeListItem }) {
  const { has, select } = useElementNavigation();
  const { change, label, path } = item;
  const td = change === 'removed' ? 'line-through' : undefined;
  const removed = change === 'removed' || undefined;
  const row = path !== null && has(path) ? path : null;
  return (
    <ElementTooltip name={label} hint={row === null}>
      {row !== null ? (
        <Anchor
          component="button"
          size="sm"
          fw={500}
          td={td}
          data-removed={removed}
          onClick={() => select(row)}
        >
          <QualifiedName name={label} />
        </Anchor>
      ) : (
        <Text span size="sm" fw={500} td={td} data-removed={removed}>
          <QualifiedName name={label} />
        </Text>
      )}
    </ElementTooltip>
  );
}
