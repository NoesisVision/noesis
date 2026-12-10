import { IconArrowsDiagonalMinimize2 } from '@tabler/icons-react';
import { MarkerType } from '@xyflow/react';
import { type CSSProperties, Fragment, useId } from 'react';
import {
  DetailSection,
  KindIcon,
} from '#/features/design-docs/element-reader.ts';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Title } from '#/shared/design-system/title.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import {
  type Bundle,
  type DrawnRelation,
  type ExploredElement,
  RELATION_WORD,
} from '../../system-model-exploration.ts';
import {
  EDGE_ARROW,
  EDGE_COLOR,
  EDGE_WORD,
  edgeDashOf,
} from './relation-colors.ts';
import classes from './bundle-details.module.css';

/*
 * A bundle read in the details dock: the two ends it joins, and each
 * relation it carries, one way and then the other, drawn as the canvas
 * would draw it — a card, an arrow in the relation's colour and dash with
 * its word over it, the card it reaches. A card clicked is taken in hand
 * and brought into view.
 */

export function BundleDetails({
  bundle,
  elements,
  onSelectElement,
  onMinimize,
}: {
  bundle: Bundle;
  elements: ReadonlyMap<string, ExploredElement>;
  onSelectElement: (id: string) => void;
  onMinimize: () => void;
}) {
  const nameOf = (id: string) => elements.get(id)?.name ?? id;
  const [one, other] = bundle.ends;
  const total = bundle.relations.length;
  // Each way the relations run, from one end to the other, the busier first.
  const ways = [
    { from: one, to: other },
    { from: other, to: one },
  ]
    .map((way) => ({
      ...way,
      relations: bundle.relations.filter(({ source }) =>
        isWithin(source, way.from, elements),
      ),
    }))
    .filter(({ relations }) => relations.length > 0)
    .toSorted((a, b) => b.relations.length - a.relations.length);
  return (
    <Stack gap="md" p="md">
      <Group component="header" align="flex-start" gap="xs" wrap="nowrap">
        <Stack gap={2} flex={1} miw={0}>
          <Text
            component="span"
            fz={11}
            fw={600}
            lts="0.06em"
            tt="uppercase"
            c="var(--noesis-secondary-text)"
          >
            Relations between modules
          </Text>
          <Title order={2} size="h4">
            {nameOf(one)} ↔ {nameOf(other)}
          </Title>
          <Text component="span" fz="xs" c="var(--noesis-secondary-text)">
            {total} {total === 1 ? 'relation' : 'relations'}
          </Text>
        </Stack>
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label="Minimize the details"
          title="Minimize the details"
          onClick={onMinimize}
        >
          <IconArrowsDiagonalMinimize2 size={18} stroke={1.6} aria-hidden />
        </ActionIcon>
      </Group>
      <Stack gap="xl">
        {ways.map(({ from, to, relations }) => (
          <DetailSection
            key={from}
            order={3}
            title={`${nameOf(from)} → ${nameOf(to)}`}
            count={relations.length}
          >
            <ul className={classes.rows}>
              {groupsOf(relations).map((group) => (
                <GroupRows
                  key={group.relations[0]!.id}
                  group={group}
                  elements={elements}
                  onSelect={onSelectElement}
                />
              ))}
            </ul>
          </DetailSection>
        ))}
      </Stack>
    </Stack>
  );
}

/** Relations from one card, or to one, read together: the card drawn once. */
interface RowGroup {
  by: 'source' | 'target' | null;
  relations: DrawnRelation[];
}

/**
 * The relations in groups: those from the same card together, then, of the
 * rest, those to the same card; each group where its first relation was.
 */
function groupsOf(relations: readonly DrawnRelation[]): RowGroup[] {
  const gather = (list: readonly DrawnRelation[], end: 'source' | 'target') => {
    const by = new Map<string, DrawnRelation[]>();
    for (const relation of list)
      by.set(relation[end], [...(by.get(relation[end]) ?? []), relation]);
    return [...by.values()];
  };
  const fromOne = gather(relations, 'source');
  const alone = fromOne.filter((each) => each.length === 1).flat();
  const toOne = gather(alone, 'target');
  const groups: RowGroup[] = [
    ...fromOne
      .filter((each) => each.length > 1)
      .map((each) => ({ by: 'source' as const, relations: each })),
    ...toOne.map((each) => ({
      by: each.length > 1 ? ('target' as const) : null,
      relations: each,
    })),
  ];
  const at = (group: RowGroup) => relations.indexOf(group.relations[0]!);
  return groups.toSorted((a, b) => at(a) - at(b));
}

/**
 * A group's rows: the card they share drawn once, across all of them, and a
 * straight bar beside it that every row's arrow leaves from or runs into —
 * drawn a piece in each row, so it meets each line exactly. Into a shared
 * card the rows' lines end at the bar, and one arrowhead goes on from it.
 */
function GroupRows({
  group: { by, relations },
  elements,
  onSelect,
}: {
  group: RowGroup;
  elements: ReadonlyMap<string, ExploredElement>;
  onSelect: (id: string) => void;
}) {
  const span = { gridRow: `1 / span ${relations.length}` };
  const shared = (id: string, column: number) => (
    <div className={classes.shared} style={{ ...span, gridColumn: column }}>
      <EndCard id={id} elements={elements} onSelect={onSelect} />
    </div>
  );
  return (
    <li
      className={classes.group}
      data-by={by ?? undefined}
      style={{ gridTemplateRows: `repeat(${relations.length}, auto)` }}
    >
      {by === 'source' && shared(relations[0]!.source, 1)}
      {by === 'target' && shared(relations[0]!.target, 3)}
      {by === 'target' && (
        <span
          className={classes.into}
          style={
            {
              ...span,
              gridColumn: 2,
              // The one head in the rows' colour, when they are all of a kind.
              ...(relations.every((r) => r.kind === relations[0]!.kind) && {
                '--relation-color': EDGE_COLOR[relations[0]!.kind],
              }),
            } as CSSProperties
          }
          aria-hidden
        />
      )}
      {relations.map((relation, row) => (
        <Fragment key={relation.id}>
          {by !== 'source' && (
            <div style={{ gridColumn: 1, gridRow: row + 1 }}>
              <EndCard
                id={relation.source}
                elements={elements}
                onSelect={onSelect}
              />
            </div>
          )}
          <div
            className={classes.lane}
            data-bar={by === null ? undefined : by}
            data-at={barAt(row, relations.length)}
            style={
              {
                gridColumn: 2,
                gridRow: row + 1,
                // Its piece of the bar in its own relation's colour.
                '--relation-color': EDGE_COLOR[relation.kind],
              } as CSSProperties
            }
          >
            <Arrow relation={relation} head={by !== 'target'} />
          </div>
          {by !== 'target' && (
            <div style={{ gridColumn: 3, gridRow: row + 1 }}>
              <EndCard
                id={relation.target}
                elements={elements}
                onSelect={onSelect}
              />
            </div>
          )}
        </Fragment>
      ))}
    </li>
  );
}

/** Which piece of the bar a row draws: from its line down, through, or up to it. */
const barAt = (row: number, rows: number) =>
  rows === 1
    ? undefined
    : row === 0
      ? 'first'
      : row === rows - 1
        ? 'last'
        : 'middle';

/** Whether the element stands in this one, or is it. */
function isWithin(
  id: string,
  around: string,
  elements: ReadonlyMap<string, ExploredElement>,
) {
  for (let at = elements.get(id); at !== undefined;) {
    if (at.id === around) return true;
    at = at.container === null ? undefined : elements.get(at.container);
  }
  return false;
}

/** One end of a relation, as a small card: its kind's icon, its name, and a behavior's block. */
function EndCard({
  id,
  elements,
  onSelect,
}: {
  id: string;
  elements: ReadonlyMap<string, ExploredElement>;
  onSelect: (id: string) => void;
}) {
  const element = elements.get(id);
  if (element === undefined) return <span />;
  const block =
    element.kind === 'behavior' && element.container !== null
      ? elements.get(element.container)?.name
      : undefined;
  return (
    <UnstyledButton
      className={classes.card}
      data-kind={element.kind}
      onClick={() => onSelect(id)}
      title={block === undefined ? element.name : `${element.name} in ${block}`}
    >
      <span className={classes.icon} aria-hidden>
        <KindIcon kind={element.kind} pattern={element.pattern} size={14} />
      </span>
      <span className={classes.names}>
        <span className={classes.name}>{element.name}</span>
        {block !== undefined && (
          <span className={classes.block}>in {block}</span>
        )}
      </span>
    </UnstyledButton>
  );
}

/**
 * The relation as the canvas draws it: its line in its colour and dash,
 * React Flow's own arrowhead at its end (the same marker, open or solid,
 * EDGE_ARROW), and its word on a small pill above it.
 */
function Arrow({
  relation,
  head,
}: {
  relation: DrawnRelation;
  /** Without one where the line runs into a bar, which goes on to the card. */
  head: boolean;
}) {
  const { dash, gap } = edgeDashOf(relation.kind);
  // A plain id, for url(#…): React's own holds colons.
  const marker = `arrow${useId().replaceAll(/\W/g, '')}`;
  const closed = EDGE_ARROW[relation.kind] === MarkerType.ArrowClosed;
  return (
    <span
      className={classes.arrow}
      style={
        {
          '--relation-color': EDGE_COLOR[relation.kind],
          '--relation-word': EDGE_WORD[relation.kind],
          '--relation-dash': dash,
          '--relation-gap': gap,
        } as CSSProperties
      }
    >
      <span className={classes.word}>{RELATION_WORD[relation.kind]}</span>
      <svg aria-hidden>
        <defs>
          {/* React Flow's marker, as its edges draw it (MarkerSymbols). */}
          <marker
            id={marker}
            viewBox="-10 -10 20 20"
            markerWidth={16}
            markerHeight={16}
            markerUnits="userSpaceOnUse"
            orient="auto-start-reverse"
            refX={0}
            refY={0}
          >
            <polyline
              className={classes.head}
              data-closed={closed || undefined}
              points={closed ? '-5,-4 0,0 -5,4 -5,-4' : '-5,-4 0,0 -5,4'}
            />
          </marker>
        </defs>
        <line
          x1="0"
          y1="50%"
          x2="100%"
          y2="50%"
          markerEnd={head ? `url(#${marker})` : undefined}
        />
      </svg>
    </span>
  );
}
