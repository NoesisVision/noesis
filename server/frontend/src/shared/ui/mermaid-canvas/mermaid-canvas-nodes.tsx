import {
  IconDatabase,
  IconDots,
  IconFold,
  IconUser,
} from '@tabler/icons-react';
import { type Node, type NodeProps, Position } from '@xyflow/react';
import { clsx } from 'clsx';
import { type MouseEvent, type ReactNode } from 'react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import '@xyflow/react/dist/base.css';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { HiddenHandle } from '#/shared/ui/diagram-canvas/hidden-handle.tsx';
import { cardShapeClass } from '#/shared/ui/diagram-shapes.tsx';
import {
  pressed,
  useCanvasElement,
  useBoxState,
} from './mermaid-canvas-reading.ts';
import type { DiagramBox, DiagramFrame } from './mermaid-graph.ts';
import classes from './mermaid-canvas.module.css';

/*
 * A mermaid diagram's boxes and frames, each drawn in its own shape.
 */

/**
 * How far a box or frame has faded in, while a drawing moves to another.
 * Carried in its data, not its style: React Flow measures a node afresh
 * each time its style changes, which on every frame of a move overruns the
 * browser's resize observers.
 */
type Fade = { fade?: number };

export type BoxNode = Node<{ box: DiagramBox } & Fade, 'box'>;

export type FrameNode = Node<{ frame: DiagramFrame } & Fade, 'frame'>;

/** What a node draws, faded as far as it has come in, if part way. */
function Faded({ fade, children }: Fade & { children: ReactNode }) {
  return fade === undefined ? (
    children
  ) : (
    <div className={classes.fading} style={{ opacity: fade }}>
      {children}
    </div>
  );
}

/** Where a line meets a box: React Flow needs a handle there to draw it. */
const Handles = () => (
  <>
    <HiddenHandle type="target" position={Position.Top} />
    <HiddenHandle type="source" position={Position.Bottom} />
  </>
);

export function BoxNodeView(props: NodeProps<BoxNode>) {
  return (
    <Faded fade={props.data.fade}>
      <BoxView {...props} />
    </Faded>
  );
}

function BoxView({ data: { box }, width = 0, height = 0 }: NodeProps<BoxNode>) {
  const { state, dimmed, onClick, onOpen, onClose } = useBoxState(box.id);
  const name = box.lines.join(' ') || box.id;
  const element = useCanvasElement(box.id);
  const common = {
    'data-state': state,
    'data-dimmed': dimmed || undefined,
    'data-box': box.shape,
    'data-quiet': box.quiet || undefined,
    'aria-pressed': state === 'selected',
    onClick: (event: MouseEvent) => onClick(box.id, pressed(event)),
  };
  const words = box.lines.map((line, index) => (
    // A line has no identity but its place in the label.
    // oxlint-disable-next-line react/no-array-index-key
    <span key={index} className={classes.line}>
      {line}
    </span>
  ));
  let body: ReactNode;
  switch (box.shape) {
    // Where a sequence diagram's lifeline ends: nothing to see or click.
    case 'point':
      return <Handles />;
    // Calls left out: on their hatched row, a badge that shows them.
    case 'fold':
      return (
        <div className={classes.fold} data-dimmed={dimmed || undefined}>
          <Handles />
          <UnstyledButton
            className={classes.foldBadge}
            aria-label={`Show the ${name} left out here`}
            onClick={() => onOpen?.(box.id)}
          >
            {name}
          </UnstyledButton>
        </div>
      );
    // What calls shown though folded by default are, and the way to fold
    // them away again: over the marking it names.
    case 'folded': {
      const marking = box.id.replace(/:title$/, '');
      return (
        <div className={classes.foldedWords} data-dimmed={dimmed || undefined}>
          <Handles />
          {onClose === undefined ? (
            <span className={classes.foldedTitle}>{name}</span>
          ) : (
            <UnstyledButton
              className={classes.foldedTitle}
              aria-label={`Fold these calls again: ${name}`}
              onClick={() => onClose(marking)}
            >
              <IconFold size={12} stroke={2} aria-hidden />
              {name}
            </UnstyledButton>
          )}
        </div>
      );
    }
    case 'start':
    case 'end':
      body = (
        <UnstyledButton
          {...common}
          className={classes.dot}
          aria-label={box.shape === 'start' ? 'Start' : 'End'}
        />
      );
      break;
    case 'bar':
      body = (
        <UnstyledButton
          {...common}
          className={classes.bar}
          aria-label="Fork or join"
        />
      );
      break;
    case 'diamond':
      body = (
        <UnstyledButton
          {...common}
          className={classes.diamond}
          aria-label={name}
        >
          <svg
            className={classes.diamondShape}
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            aria-hidden
          >
            <polygon
              points={`${width / 2},1 ${width - 1},${height / 2} ${width / 2},${height - 1} 1,${height / 2}`}
            />
          </svg>
          <span className={classes.words}>{words}</span>
        </UnstyledButton>
      );
      break;
    case 'class':
      body = (
        <UnstyledButton
          {...common}
          className={clsx(classes.card, classes.table, cardShapeClass)}
          data-shape="box"
          aria-label={`${name}, class`}
        >
          <span className={classes.tableHead}>
            {box.annotations.map((note) => (
              <span key={note} className={classes.annotation}>
                «{note}»
              </span>
            ))}
            <span className={classes.line}>{name}</span>
          </span>
          {box.members.length > 0 && (
            <span className={classes.rows}>
              {box.members.map((member, index) => (
                // oxlint-disable-next-line react/no-array-index-key
                <span key={index} className={classes.row}>
                  {member}
                </span>
              ))}
            </span>
          )}
          {box.methods.length > 0 && (
            <span className={classes.rows}>
              {box.methods.map((method, index) => (
                // oxlint-disable-next-line react/no-array-index-key
                <span key={index} className={classes.row}>
                  {method}
                </span>
              ))}
            </span>
          )}
        </UnstyledButton>
      );
      break;
    case 'entity':
      body = (
        <UnstyledButton
          {...common}
          className={clsx(classes.card, classes.table, cardShapeClass)}
          data-shape="box"
          aria-label={`${name}, entity`}
        >
          <span className={classes.tableHead}>
            <span className={classes.line}>{name}</span>
          </span>
          {box.attributes.length > 0 && (
            <span className={clsx(classes.rows, classes.attributes)}>
              {box.attributes.map((attribute, index) => (
                // oxlint-disable-next-line react/no-array-index-key
                <span key={index} className={classes.attribute}>
                  <span>{attribute.name}</span>
                  <span className={classes.type}>{attribute.type}</span>
                  <span className={classes.keys}>
                    {attribute.keys.join(', ')}
                  </span>
                </span>
              ))}
            </span>
          )}
        </UnstyledButton>
      );
      break;
    default:
      body = (
        <UnstyledButton
          {...common}
          className={clsx(
            classes.card,
            box.shape !== 'circle' && box.shape !== 'note' && cardShapeClass,
          )}
          data-shape={box.shape === 'pill' ? 'pill' : 'box'}
          data-menu={box.menu || undefined}
          // An element's box is told by the canvas's one tooltip, as the
          // exploration's cards are.
          data-element-tip={element?.tip}
          data-element-kind={element?.kind}
          aria-label={element === undefined ? name : `${name}, ${element.kind}`}
        >
          {element !== undefined && (
            <span className={classes.kindIcon} aria-hidden>
              {element.icon}
            </span>
          )}
          {box.shape === 'actor' && (
            <IconUser
              size={16}
              stroke={1.7}
              aria-hidden
              className={classes.icon}
            />
          )}
          {box.shape === 'database' && (
            <IconDatabase
              size={16}
              stroke={1.7}
              aria-hidden
              className={classes.icon}
            />
          )}
          <span className={classes.words}>{words}</span>
        </UnstyledButton>
      );
  }
  if (box.menu)
    body = (
      <>
        {body}
        {/* Beside the box's own button, not in it: its menu, opened where a
            right-click on the box opens it, under the button. */}
        <ActionIcon
          variant="subtle"
          color="gray"
          size="sm"
          className={classes.boxMenu}
          aria-label={`More for ${name}`}
          aria-haspopup="menu"
          data-dimmed={dimmed || undefined}
          onClick={(event: MouseEvent<HTMLButtonElement>) => {
            const { left, bottom } =
              event.currentTarget.getBoundingClientRect();
            event.currentTarget.dispatchEvent(
              new globalThis.MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: left,
                clientY: bottom + 4,
              }),
            );
          }}
        >
          <IconDots size={16} stroke={1.8} aria-hidden />
        </ActionIcon>
      </>
    );
  return (
    <>
      <Handles />
      {body}
    </>
  );
}

export function FrameNodeView({ data: { frame, fade } }: NodeProps<FrameNode>) {
  return (
    <Faded fade={fade}>
      {frame.kind === undefined ? (
        <BlockFrame frame={frame} />
      ) : (
        <SequenceMarking frame={frame} />
      )}
    </Faded>
  );
}

/**
 * A sequence's own marking, under what it marks and never picked: calls
 * folded away, hatched, with what they are over them when shown; or the
 * lifeline it is read for, tinted.
 */
function SequenceMarking({ frame }: { frame: DiagramFrame }) {
  return (
    <div
      className={classes[frame.kind ?? 'folded']}
      data-shown={frame.shown || undefined}
    >
      <Handles />
    </div>
  );
}

/** A block of the diagram — `loop`, `alt`, a section — round what it holds. */
function BlockFrame({ frame }: { frame: DiagramFrame }) {
  const { state, dimmed, onClick } = useBoxState(frame.id);
  return (
    <Box
      className={classes.frame}
      data-state={state}
      data-dimmed={dimmed || undefined}
      // The frame's room is the pointer's alone; its title is the
      // keyboard's way to the same.
      onClick={(event) => {
        if (event.target === event.currentTarget)
          onClick(frame.id, pressed(event));
      }}
    >
      <Handles />
      <UnstyledButton
        className={classes.frameTitle}
        aria-pressed={state === 'selected'}
        onClick={(event) => onClick(frame.id, pressed(event))}
      >
        {frame.title || frame.id}
      </UnstyledButton>
    </Box>
  );
}
