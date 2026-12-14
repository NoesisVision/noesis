import {
  IconArrowRight,
  IconArrowsDiagonalMinimize2,
  IconArrowsHorizontal,
} from '@tabler/icons-react';
import { type CSSProperties, useState } from 'react';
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
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import {
  type Bundle,
  type DrawnRelation,
  type DrawnRelationKind,
  type ExploredElement,
  RELATION_WORD,
  sidesOf,
} from '../../system-model-exploration.ts';
import { EDGE_WORD } from './relation-colors.ts';
import { RelationSample, RelationWires } from './relation-wires.tsx';
import classes from './bundle-details.module.css';

/*
 * A bundle read in the details dock: the two ends it joins, and the
 * relations it carries, a section for each kind — under its word, the cards
 * they leave on the left and those they reach on the right, each drawn once,
 * joined by curves in the relation's colour and dash. A card pointed at
 * keeps its own relations clear and the rest steps back; clicked, it is
 * taken in hand and brought into view.
 */

type Elements = ReadonlyMap<string, ExploredElement>;

export function BundleDetails({
  bundle,
  elements,
  onSelectElement,
  onMinimize,
}: {
  bundle: Bundle;
  elements: Elements;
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
  const oneWay = ways.length === 1;
  const { from, to } = ways[0] ?? { from: one, to: other };
  const Joined = oneWay ? IconArrowRight : IconArrowsHorizontal;
  const kindsOf = (relations: readonly DrawnRelation[], order: 3 | 4) =>
    bundle.counts
      .map(({ kind }) => ({
        kind,
        carried: relations.filter((each) => each.kind === kind),
      }))
      .filter(({ carried }) => carried.length > 0)
      .map(({ kind, carried }) => (
        <RelationsOfKind
          key={kind}
          kind={kind}
          relations={carried}
          order={order}
          elements={elements}
          onSelect={onSelectElement}
        />
      ));
  return (
    <>
      <Group
        component="header"
        align="flex-start"
        gap="sm"
        wrap="nowrap"
        className={classes.header}
      >
        <Stack gap={10} flex={1} miw={0}>
          <Title order={2} size={15} className={classes.ends}>
            <End id={from} elements={elements} />
            <Joined
              size={18}
              stroke={1.7}
              aria-hidden
              className={classes.joined}
            />
            <VisuallyHidden>{oneWay ? ' to ' : ' and '}</VisuallyHidden>
            <End id={to} elements={elements} />
          </Title>
          <Text component="span" fz="xs" c="var(--noesis-secondary-text)">
            {total} {total === 1 ? 'relation' : 'relations'}
            {bundle.ends.every((id) => elements.get(id)?.kind === 'module') &&
              ' between modules'}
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
      <Stack gap={26} px="lg" pt="lg" pb="xl">
        {oneWay
          ? kindsOf(bundle.relations, 3)
          : ways.map((way) => (
              <DetailSection
                key={way.from}
                order={3}
                title={`${nameOf(way.from)} → ${nameOf(way.to)}`}
                count={way.relations.length}
              >
                <Stack gap={26}>{kindsOf(way.relations, 4)}</Stack>
              </DetailSection>
            ))}
      </Stack>
    </>
  );
}

/** One end of the bundle, as a small frame: a module in stone, a block in grey. */
function End({ id, elements }: { id: string; elements: Elements }) {
  const element = elements.get(id);
  const name = element?.name ?? id;
  return (
    <span className={classes.end} data-kind={element?.kind} title={name}>
      {element !== undefined && (
        <span className={classes.icon} aria-hidden>
          <KindIcon kind={element.kind} pattern={element.pattern} size={16} />
        </span>
      )}
      <span className={classes.cut}>{name}</span>
    </span>
  );
}

/** A card's height, in pixels: of one line, and with a behavior's block under its name. */
const ROW = { plain: 36, held: 44 };
const ROW_GAP = 8;

/** The relations of one kind, one way: its word and count, then what it joins. */
function RelationsOfKind({
  kind,
  relations,
  order,
  elements,
  onSelect,
}: {
  kind: DrawnRelationKind;
  relations: readonly DrawnRelation[];
  order: 3 | 4;
  elements: Elements;
  onSelect: (id: string) => void;
}) {
  const [pointed, setPointed] = useState<string | null>(null);
  const { sources, targets } = sidesOf(relations);
  const ids = [...sources, ...targets];
  const row = ids.some((id) => blockOf(id, elements) !== undefined)
    ? ROW.held
    : ROW.plain;
  const heightOf = (count: number) => count * (row + ROW_GAP) - ROW_GAP;
  const height = heightOf(Math.max(sources.length, targets.length));
  // Where each card's middle is: a side with fewer stands in the middle,
  // as the stylesheet sets its column.
  const middlesOf = (side: readonly string[]) =>
    new Map(
      side.map((id, place) => [
        id,
        (height - heightOf(side.length)) / 2 +
          place * (row + ROW_GAP) +
          row / 2,
      ]),
    );
  const isClear = ({ source, target }: DrawnRelation) =>
    pointed === null || source === pointed || target === pointed;
  const clear = new Set(
    relations.filter(isClear).flatMap(({ source, target }) => [source, target]),
  );
  const cardsOf = (side: readonly string[]) => (
    <ul className={classes.side}>
      {side.map((id) => (
        <li key={id}>
          <EndCard
            id={id}
            elements={elements}
            reaches={relations
              .filter(({ source }) => source === id)
              .map(({ target }) => elements.get(target)?.name ?? target)}
            word={RELATION_WORD[kind]}
            faded={!clear.has(id)}
            onSelect={onSelect}
            onPoint={setPointed}
          />
        </li>
      ))}
    </ul>
  );
  return (
    <Stack component="section" gap={14}>
      <Title
        order={order}
        size={13}
        className={classes.kind}
        style={{ '--relation-word': EDGE_WORD[kind] } as CSSProperties}
      >
        <RelationSample kind={kind} />
        {RELATION_WORD[kind]}
        <span className={classes.count}>{relations.length}</span>
      </Title>
      <div
        className={classes.joins}
        style={
          {
            '--row': `${row}px`,
            '--row-gap': `${ROW_GAP}px`,
          } as CSSProperties
        }
      >
        {cardsOf(sources)}
        <RelationWires
          kind={kind}
          relations={relations}
          sources={middlesOf(sources)}
          targets={middlesOf(targets)}
          height={height}
          isClear={isClear}
        />
        {cardsOf(targets)}
      </div>
    </Stack>
  );
}

/** Whether the element stands in this one, or is it. */
function isWithin(id: string, around: string, elements: Elements) {
  for (let at = elements.get(id); at !== undefined;) {
    if (at.id === around) return true;
    at = at.container === null ? undefined : elements.get(at.container);
  }
  return false;
}

/** The name of the block a behavior belongs to; nothing for any other element. */
function blockOf(id: string, elements: Elements) {
  const element = elements.get(id);
  return element?.kind === 'behavior' && element.container !== null
    ? elements.get(element.container)?.name
    : undefined;
}

/** One end of a relation, as a small card: its kind's icon, its name, and a behavior's block. */
function EndCard({
  id,
  elements,
  reaches,
  word,
  faded,
  onSelect,
  onPoint,
}: {
  id: string;
  elements: Elements;
  /** What its relations here reach, read out in place of the curves. */
  reaches: readonly string[];
  word: string;
  faded: boolean;
  onSelect: (id: string) => void;
  onPoint: (id: string | null) => void;
}) {
  const element = elements.get(id);
  if (element === undefined) return null;
  const block = blockOf(id, elements);
  return (
    <UnstyledButton
      className={classes.card}
      data-kind={element.kind}
      data-faded={faded || undefined}
      title={block === undefined ? element.name : `${element.name} in ${block}`}
      onClick={() => onSelect(id)}
      onPointerEnter={() => onPoint(id)}
      onPointerLeave={() => onPoint(null)}
      onFocus={() => onPoint(id)}
      onBlur={() => onPoint(null)}
    >
      <span className={classes.icon} aria-hidden>
        <KindIcon kind={element.kind} pattern={element.pattern} size={15} />
      </span>
      <span className={classes.names}>
        <span className={classes.cut}>{element.name}</span>
        {block !== undefined && (
          <span className={`${classes.cut} ${classes.block}`}>in {block}</span>
        )}
      </span>
      {reaches.length > 0 && (
        <VisuallyHidden>
          , {word} {reaches.join(', ')}
        </VisuallyHidden>
      )}
    </UnstyledButton>
  );
}
