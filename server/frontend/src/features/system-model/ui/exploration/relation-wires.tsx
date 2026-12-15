import { MarkerType } from '@xyflow/react';
import type { CSSProperties } from 'react';
import type {
  DrawnRelation,
  DrawnRelationKind,
} from '../../system-model-exploration.ts';
import { EDGE_ARROW, EDGE_COLOR, edgeDashOf } from './relation-colors.ts';
import classes from './relation-wires.module.css';

const LANE = 104;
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
  sources: ReadonlyMap<string, number>;
  targets: ReadonlyMap<string, number>;
  height: number;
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
