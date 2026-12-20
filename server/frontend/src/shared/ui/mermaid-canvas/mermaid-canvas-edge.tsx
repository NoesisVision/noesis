import {
  BaseEdge,
  type Edge,
  type EdgeProps,
  EdgeLabelRenderer,
} from '@xyflow/react';
import { clsx } from 'clsx';
import { type CSSProperties } from 'react';
import '@xyflow/react/dist/base.css';
import { useCanvasElement } from './mermaid-canvas-reading.ts';
import type { DiagramLine, LineEnd } from './mermaid-graph.ts';
import type { PlacedLine, Point, Rect } from './mermaid-layout.ts';
import classes from './mermaid-canvas.module.css';

export type LineChange = 'added' | 'modified' | 'removed';

export type LineEdge = Edge<
  {
    line: DiagramLine;
    placed: PlacedLine;
    markers: string;
    tone: 'highlighted' | 'faded' | undefined;
    playing: boolean;
    inked?: boolean;
    change?: LineChange;
    fade?: number;
  },
  'line'
>;

function pathThrough(points: Point[], radius = 6): string {
  if (points.length === 0) return '';
  const [first, ...rest] = points;
  let path = `M ${first!.x} ${first!.y}`;
  for (let index = 0; index < rest.length; index++) {
    const at = rest[index]!;
    const next = rest[index + 1];
    const from = points[index]!;
    if (next === undefined) {
      path += ` L ${at.x} ${at.y}`;
      break;
    }
    const into = Math.hypot(at.x - from.x, at.y - from.y);
    const out = Math.hypot(next.x - at.x, next.y - at.y);
    const r = Math.min(radius, into / 2, out / 2);
    const before = {
      x: at.x - ((at.x - from.x) / into) * r,
      y: at.y - ((at.y - from.y) / into) * r,
    };
    const after = {
      x: at.x + ((next.x - at.x) / out) * r,
      y: at.y + ((next.y - at.y) / out) * r,
    };
    path += ` L ${before.x} ${before.y} Q ${at.x} ${at.y} ${after.x} ${after.y}`;
  }
  return path;
}

const labelStyle = (rect: Rect): CSSProperties => ({
  transform: `translate(${rect.x}px, ${rect.y}px)`,
  width: rect.width,
  height: rect.height,
});

export function LineEdgeView({ id, data }: EdgeProps<LineEdge>) {
  const element = useCanvasElement(id);
  if (data === undefined) return null;
  const { line, placed, markers } = data;
  const path = pathThrough(placed.points);
  const tipped = {
    'data-element-tip': element?.tip,
    'data-element-kind': element?.kind,
  };
  const className = data.tone === undefined ? undefined : classes[data.tone];
  const tone =
    data.change ?? (data.tone === 'highlighted' ? 'h' : data.inked ? 'i' : 'n');
  const marker = (end: LineEnd) =>
    end === 'none' ? undefined : `url(#${markers}-${end}-${tone})`;
  return (
    <>
      <BaseEdge
        path={path}
        markerStart={marker(line.sourceEnd)}
        markerEnd={marker(line.targetEnd)}
        style={data.fade === undefined ? undefined : { opacity: data.fade }}
        interactionWidth={0}
      />
      <path
        d={path}
        fill="none"
        strokeOpacity={0}
        strokeWidth={20}
        className="react-flow__edge-interaction"
        {...tipped}
      />
      <EdgeLabelRenderer>
        {[
          [line.label, placed.label, classes.label],
          [line.sourceLabel, placed.sourceLabel, classes.endLabel],
          [line.targetLabel, placed.targetLabel, classes.endLabel],
        ].map(([text, rect, kind], index) =>
          text !== null && rect !== null ? (
            <div
              // oxlint-disable-next-line react/no-array-index-key
              key={index}
              className={clsx(classes.labelBox, kind as string, className)}
              data-line={id}
              data-change={data.change}
              {...tipped}
              style={{
                ...labelStyle(rect as Rect),
                ...(data.fade === undefined ? {} : { opacity: data.fade }),
              }}
            >
              {text as string}
            </div>
          ) : null,
        )}
      </EdgeLabelRenderer>
    </>
  );
}
