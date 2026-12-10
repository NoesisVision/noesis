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

/*
 * All the relations between two modules, drawn through ports: a small ring
 * where the line leaves each frame's edge, and between them a faint dotted
 * curve, square to each edge. How many of each kind it carries is a pill
 * in the middle of the line. Rings, line and pill keep their size
 * on the screen however far off the diagram is looked at from (--zoom,
 * written on the edge layers as the canvas moves: exploration-view.tsx).
 */

export type BundleEdge = Edge<
  {
    counts: Bundle['counts'];
    /** Read out: how many relations, between which two. */
    name: string;
    /** Where it stands to what is in hand; nothing with none. */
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
            // In the middle of the line, as large on the screen at any zoom.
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
