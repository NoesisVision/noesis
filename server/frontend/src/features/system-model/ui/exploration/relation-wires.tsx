import { MarkerType } from '@xyflow/react';
import type { CSSProperties } from 'react';
import type {
  DrawnRelation,
  DrawnRelationKind,
} from '../../system-model-exploration.ts';
import { EDGE_ARROW, EDGE_COLOR, edgeDashOf } from './relation-colors.ts';
import classes from './relation-wires.module.css';

/*
 * Relations of one kind drawn between two columns of cards, as the canvas
 * draws them: in the kind's colour, dash and arrowhead. Each leaves a small
 * ring at its card, as a bundle leaves a module's port, and curves to the
 * card it reaches. Decorative: the cards say in words what they reach.
 */

/** Between the columns, in pixels; the stylesheet's middle column is as wide. */
const LANE = 104;
/** Where the arrowhead starts, and its point, clear of the card. */
const HEAD = { from: LANE - 9, to: LANE - 2 };

const lookOf = (kind: DrawnRelationKind) => {
  const { dash, gap } = edgeDashOf(kind);
  return {
    '--relation-color': EDGE_COLOR[kind],
    '--relation-dash': dash,
    '--relation-gap': gap,
  } as CSSProperties;
};

export function RelationWires({
  kind,
  relations,
  sources,
  targets,
  height,
  isClear,
}: {
  kind: DrawnRelationKind;
  relations: readonly DrawnRelation[];
  /** How far down each card's middle is. */
  sources: ReadonlyMap<string, number>;
  targets: ReadonlyMap<string, number>;
  height: number;
  /** Whether the relation is one of those pointed at; all are, with none. */
  isClear: (relation: DrawnRelation) => boolean;
}) {
  const clear = relations.filter(isClear);
  const faded = relations.filter((relation) => !isClear(relation));
  const leaves = new Set(clear.map(({ source }) => source));
  const reached = new Set(clear.map(({ target }) => target));
  return (
    <svg
      className={classes.wires}
      width={LANE}
      height={height}
      style={lookOf(kind)}
      aria-hidden
    >
      {/* Those kept clear last, so drawn over the rest. */}
      {[...faded, ...clear].map((relation) => {
        const from = sources.get(relation.source) ?? 0;
        const to = targets.get(relation.target) ?? 0;
        return (
          <path
            key={relation.id}
            className={classes.wire}
            data-faded={!isClear(relation) || undefined}
            d={`M4,${from} C${LANE * 0.5},${from} ${LANE * 0.42},${to} ${HEAD.from},${to}`}
          />
        );
      })}
      {[...sources].map(([id, y]) => (
        <circle
          key={id}
          className={classes.port}
          data-faded={!leaves.has(id) || undefined}
          cx={4}
          cy={y}
          r={3}
        />
      ))}
      {[...targets].map(([id, y]) => (
        <Head
          key={id}
          kind={kind}
          from={HEAD.from}
          to={HEAD.to}
          y={y}
          faded={!reached.has(id)}
        />
      ))}
    </svg>
  );
}

/** A short piece of the relation's line, beside its word. */
export function RelationSample({ kind }: { kind: DrawnRelationKind }) {
  return (
    <svg
      className={classes.sample}
      width={30}
      height={10}
      style={lookOf(kind)}
      aria-hidden
    >
      <path className={classes.wire} d="M0,5 H22" />
      <Head kind={kind} from={21} to={28} y={5} faded={false} />
    </svg>
  );
}

/** The kind's arrowhead: open, or filled. */
function Head({
  kind,
  from,
  to,
  y,
  faded,
}: {
  kind: DrawnRelationKind;
  from: number;
  to: number;
  y: number;
  faded: boolean;
}) {
  const closed = EDGE_ARROW[kind] === MarkerType.ArrowClosed;
  return (
    <path
      className={classes.head}
      data-closed={closed || undefined}
      data-faded={faded || undefined}
      d={`M${from},${y - 4} L${to},${y} L${from},${y + 4}${closed ? ' Z' : ''}`}
    />
  );
}
