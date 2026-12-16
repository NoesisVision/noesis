import {
  BaseEdge,
  type Edge,
  EdgeLabelRenderer,
  type EdgeProps,
  getBezierPath,
  useInternalNode,
} from '@xyflow/react';
import type { CSSProperties } from 'react';
import { floatingEndsOf } from '#/shared/ui/diagram-canvas/floating-edge.tsx';
import { type Bundle, RELATION_WORD } from '../../system-model-exploration.ts';
import { EDGE_COLOR, EDGE_WORD } from './relation-colors.ts';
import classes from './exploration.module.css';

export type BundleEdge = Edge<
  {
    counts: Bundle['counts'];
    name: string;
    highlight: 'highlighted' | 'faded' | undefined;
    onSelect: () => void;
  },
  'bundle'
>;

export function BundleEdgeView({
  id,
  source,
  target,
  data,
}: EdgeProps<BundleEdge>) {
  const from = useInternalNode(source);
  const to = useInternalNode(target);
  if (from === undefined || to === undefined || data === undefined) return null;
  const ends = floatingEndsOf(from, to);
  const [path, x, y] = getBezierPath(ends);
  return (
    <>
      <BaseEdge id={id} path={path} interactionWidth={16} />
      <circle
        className={classes.bundlePort}
        cx={ends.sourceX}
        cy={ends.sourceY}
      />
      <circle
        className={classes.bundlePort}
        cx={ends.targetX}
        cy={ends.targetY}
      />
      <EdgeLabelRenderer>
        <button
          type="button"
          className={`${classes.bundlePill} nodrag nopan`}
          aria-label={data.name}
          data-highlight={data.highlight}
          title={data.name}
          onClick={(event) => {
            event.stopPropagation();
            data.onSelect();
          }}
          style={{
            transform: `translate(${x}px, ${y}px) scale(calc(1 / var(--zoom, 1))) translate(-50%, -50%)`,
          }}
        >
          {data.counts.map(({ kind, count }) => (
            <span
              key={kind}
              className={classes.bundleCount}
              title={RELATION_WORD[kind]}
              style={
                {
                  '--relation-color': EDGE_COLOR[kind],
                  '--relation-word': EDGE_WORD[kind],
                } as CSSProperties
              }
            >
              {count}
            </span>
          ))}
        </button>
      </EdgeLabelRenderer>
    </>
  );
}
