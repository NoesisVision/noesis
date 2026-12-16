import { type NodeProps, Position } from '@xyflow/react';
import { type CSSProperties, Fragment, memo, useContext, useRef } from 'react';
import { ChangeMark, KindIcon } from '#/features/design-docs/element-reader.ts';
import { Box } from '#/shared/design-system/box.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { addressOf } from '#/shared/model/element-id.ts';
import { HiddenHandle } from '#/shared/ui/diagram-canvas/hidden-handle.tsx';
import {
  BevelFace,
  BevelFrame,
  BevelRing,
  cardShapeClass,
  shapeOf,
} from '#/shared/ui/diagram-shapes.tsx';
import { groupLabelOf, kindWordOf } from '../../system-model-exploration.ts';
import { type ExplorationNode } from './exploration-node.ts';
import {
  ExplorationReadingContext,
  useSelectionState,
} from './exploration-reading.ts';
import { nameWidthOf, nameWordsOf, paddingOf } from './layout-exploration.ts';
import { Contains, Remove } from './node-controls.tsx';
import { hiddenSlotsWord, SLOT_GROUPS } from './reach-words.ts';
import { SlotBadges } from './slot-badges.tsx';
import { CLICK_SLOP, useViewingFromFrame } from './use-viewing-from-frame.ts';
import classes from './exploration.module.css';

export * from './exploration-node.ts';
export * from './reach-words.ts';
export * from './use-reaches.ts';
export * from './reach-menu.tsx';
export * from './node-controls.tsx';
export * from './use-viewing-from-frame.ts';

const withState = (
  label: string,
  state: 'selected' | 'related' | 'path' | undefined,
) =>
  state === 'related'
    ? `${label}, related to the selection`
    : state === 'path'
      ? `${label}, holds the selection`
      : label;

export function ElementNode({
  data,
  width,
  height,
}: NodeProps<ExplorationNode>) {
  return <ElementCard data={data} width={width} height={height} />;
}

const ElementCard = memo(function ElementCard({
  data,
  width,
  height,
}: Pick<NodeProps<ExplorationNode>, 'data' | 'width' | 'height'>) {
  const { element, holds } = data.placed;
  const kindShape = shapeOf(element.kind, element.pattern);
  const shape = holds ? undefined : kindShape;
  const bevelled = kindShape === 'bevel';
  const frameShape = holds && bevelled ? kindShape : undefined;
  const { state, onSelect } = useSelectionState(element.id);
  const { badges, changes, noOutput, stepping, onInto, slotsHidden } =
    useContext(ExplorationReadingContext);
  const change = changes.get(element.id);
  const hid = SLOT_GROUPS.filter((group) => slotsHidden[group].has(element.id));
  const goInto = () => onInto(element.id);
  const carried = badges.get(element.id) ?? [];
  const givesNothing = noOutput.has(element.id);
  const badged = carried.length > 0 || givesNothing;
  const select = (adding: boolean) => onSelect(element.id, adding);
  const viewing = useViewingFromFrame(select, goInto);
  const pressedTop = useRef<{ x: number; y: number } | null>(null);
  const words =
    element.kind === 'module' ? nameWordsOf(element.name) : [element.name];
  const label = (
    <span className={classes.nameLine} data-part="name">
      {change === undefined ? (
        <KindIcon kind={element.kind} pattern={element.pattern} size={16} />
      ) : (
        <ChangeMark
          change={change}
          color={`var(--noesis-diagram-change-${change})`}
        >
          <KindIcon kind={element.kind} pattern={element.pattern} size={16} />
        </ChangeMark>
      )}
      <Text
        component="span"
        className={classes.name}
        fz="sm"
        fw={600}
        truncate={element.kind !== 'behavior'}
      >
        {words.map((word, index) => (
          <Fragment key={index}>
            {index > 0 && <wbr />}
            {word}
          </Fragment>
        ))}
      </Text>
    </span>
  );
  const button = (
    <UnstyledButton
      className={
        holds ? classes.containerLabel : `${classes.card} ${cardShapeClass}`
      }
      data-shape={shape}
      data-part={holds ? 'frame-label' : 'card'}
      data-kind={element.kind}
      data-pattern={element.pattern}
      data-state={holds ? undefined : state}
      aria-pressed={state === 'selected'}
      aria-label={withState(
        `${element.name}, ${kindWordOf(element)}${change === undefined ? '' : `, ${change}`}${hid.length > 0 ? `, ${hiddenSlotsWord(hid)} hidden` : ''}`,
        state,
      )}
      data-element-tip={addressOf(element.id)}
      data-element-kind={groupLabelOf(element.pattern ?? element.kind)}
      onClick={(event) => {
        const adding = event.ctrlKey || event.metaKey;
        if (adding || !goInto()) onSelect(element.id, adding);
      }}
    >
      {shape === 'bevel' && <BevelFace />}
      {label}
    </UnstyledButton>
  );
  return (
    <Box
      {...(holds ? viewing : {})}
      className={holds ? classes.container : classes.holder}
      data-part={holds ? 'container' : 'holder'}
      data-kind={element.kind}
      data-pattern={element.pattern}
      data-state={holds ? state : undefined}
      data-shape={frameShape}
      data-change={change}
      data-standing={state}
      data-leaving={data.leaving || undefined}
      data-badged={badged || undefined}
      data-stepped-back-from={stepping.steppedBackFrom.get(element.id)}
      data-hollow-from={stepping.hollowFrom.get(element.id)}
      data-nested={element.parent !== null || undefined}
      style={
        {
          '--name-width': nameWidthOf(element.name),
          ...(words.length > 1 && {
            '--word-width': Math.max(...words.map(nameWidthOf)),
            '--name-words': words.length,
          }),
          '--frame-width': width ?? data.placed.width,
          '--frame-height': height ?? data.placed.height,
        } as CSSProperties
      }
    >
      <HiddenHandle type="target" position={Position.Top} />
      {frameShape !== undefined && (
        <BevelFrame
          width={width ?? data.placed.width}
          height={height ?? data.placed.height}
        />
      )}
      {holds ? (
        <Box
          className={classes.frameTop}
          data-part="frame-top"
          style={
            badged
              ? ({
                  '--frame-top': `${paddingOf(element, { badges, noOutput }).top}px`,
                } as CSSProperties)
              : undefined
          }
          onDoubleClick={(event) => {
            if (event.target === event.currentTarget) goInto();
          }}
          onPointerDown={(event) => {
            pressedTop.current =
              event.target === event.currentTarget
                ? { x: event.clientX, y: event.clientY }
                : null;
          }}
          onClick={(event) => {
            const from = pressedTop.current;
            pressedTop.current = null;
            if (
              from !== null &&
              event.target === event.currentTarget &&
              Math.hypot(event.clientX - from.x, event.clientY - from.y) <
                CLICK_SLOP
            )
              select(event.ctrlKey || event.metaKey);
          }}
        >
          {button}
        </Box>
      ) : (
        button
      )}
      <SlotBadges badges={carried} noOutput={givesNothing} frame={holds} />
      {bevelled && state === 'related' && (
        <BevelRing
          width={width ?? data.placed.width}
          height={height ?? data.placed.height}
        />
      )}
      <Contains element={element} holds={holds} />
      <Remove id={element.id} name={element.name} holds={holds} />
      <HiddenHandle type="source" position={Position.Bottom} />
    </Box>
  );
});
