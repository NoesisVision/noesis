import { type Node, type NodeProps, Position } from '@xyflow/react';
import { clsx } from 'clsx';
import { createContext, type ReactElement, useContext } from 'react';
import { ChangeMark } from '#/features/design-docs/ui/model-tree/change-mark.tsx';
import { KindIcon } from '#/features/design-docs/ui/model-tree/kind-icon.tsx';
import {
  type OutlineChange,
  patternLabelOf,
} from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { counted } from '#/features/design-docs/ui/plural.ts';
import { Box } from '#/shared/design-system/box.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { addressOf, kindOf } from '#/shared/model/element-id.ts';
import { HiddenHandle } from '#/shared/ui/diagram-canvas/hidden-handle.tsx';
import {
  BevelFace,
  BevelRing,
  type CardShape,
  cardShapeClass,
  shapeOf,
} from '#/shared/ui/diagram-shapes.tsx';
import { ElementTooltip } from '../element-details/element-tooltip.tsx';
import { fades, KINDS } from './architecture-kinds.ts';
import type { DiagramFocus } from './architecture-selection.ts';
import {
  type Caption,
  type LaidOutNode,
  octagonPoints,
} from './layout-architecture.ts';
import classes from './architecture-diagram.module.css';

export type DiagramNode = Node<{ node: LaidOutNode }>;

export interface DiagramReading {
  focus: DiagramFocus;
  clear: ReadonlySet<string> | null;
  findings: ReadonlyMap<string, { warnings: number; notes: number }>;
  overlays: { checks: boolean; rules: boolean; changes: boolean };
  changeColour: (change: OutlineChange) => { color: string } | null;
  pickedKinds: readonly LaidOutNode['kind'][] | undefined;
  onSelect: (id: string) => void;
  onLetGo: (() => void) | undefined;
}

const NOTHING_READ: DiagramReading = {
  focus: { selected: new Set(), related: new Set() },
  clear: null,
  findings: new Map(),
  overlays: { checks: false, rules: false, changes: false },
  changeColour: () => null,
  pickedKinds: undefined,
  onSelect: () => {},
  onLetGo: undefined,
};

export const DiagramReadingContext = createContext(NOTHING_READ);

function useCard(node: LaidOutNode) {
  const {
    focus,
    clear,
    findings,
    overlays,
    changeColour,
    pickedKinds,
    onSelect,
    onLetGo,
  } = useContext(DiagramReadingContext);
  const found = overlays.checks ? findings.get(node.id) : undefined;
  const change: OutlineChange = overlays.changes
    ? (node.element?.change ?? node.change ?? 'unchanged')
    : 'unchanged';
  return {
    state: focus.selected.has(node.id)
      ? ('selected' as const)
      : focus.related.has(node.id)
        ? ('related' as const)
        : undefined,
    warnings: found?.warnings ?? 0,
    notes: found?.notes ?? 0,
    rules:
      overlays.rules && node.element !== null
        ? node.element.rules.length
        : null,
    change,
    changeColour: changeColour(change)?.color,
    faded: fades(node.kind, pickedKinds),
    dimmed: clear !== null && !clear.has(node.id),
    onClick: () =>
      focus.selected.has(node.id) && onLetGo !== undefined
        ? onLetGo()
        : onSelect(node.selects),
  };
}

export function HexagonNode({
  data,
  width = 0,
  height = 0,
}: NodeProps<DiagramNode>) {
  const { node } = data;
  const { state, dimmed, change, onClick } = useCard(node);
  return (
    <Box
      className={classes.frame}
      data-state={state}
      data-dimmed={dimmed || undefined}
      data-change={change === 'unchanged' ? undefined : change}
    >
      <svg
        width={width}
        height={height}
        aria-hidden
        className={classes.hexagon}
      >
        <polygon points={octagonPoints(width, height, node.cut ?? 0)} />
      </svg>
      <Captions captions={node.captions} />
      <Details id={node.selects}>
        <UnstyledButton
          className={classes.moduleLabel}
          aria-pressed={state === 'selected'}
          aria-label={withState(
            `${node.label}, ${KINDS[node.kind].word} drawn as an octagon${change === 'unchanged' ? '' : `, ${change}`}`,
            state,
          )}
          onClick={onClick}
        >
          <Text component="span" inherit fw={700}>
            {node.label}
          </Text>{' '}
          <Text
            component="span"
            inherit
            fz="xs"
            c="var(--noesis-secondary-text)"
          >
            {KINDS[node.kind].word}
          </Text>
        </UnstyledButton>
      </Details>
    </Box>
  );
}

export function DomainCoreNode({
  data,
  width = 0,
  height = 0,
}: NodeProps<DiagramNode>) {
  const { node } = data;
  const { dimmed } = useCard(node);
  return (
    <Box
      className={classes.frame}
      data-kind={node.kind}
      data-dimmed={dimmed || undefined}
    >
      <svg width={width} height={height} aria-hidden className={classes.core}>
        <polygon points={octagonPoints(width, height, node.cut ?? 0)} />
      </svg>
      <Captions captions={node.captions} />
      <Text
        component="span"
        className={classes.ringLabel}
        inherit
        fz={11}
        lts="0.06em"
        tt="uppercase"
      >
        {data.node.label}
      </Text>
    </Box>
  );
}

function Captions({ captions }: { captions: Caption[] | undefined }) {
  return captions?.map(({ text, x, y, width }) => (
    <Text
      key={text}
      component="span"
      className={classes.caption}
      inherit
      fz={11}
      lts="0.06em"
      tt="uppercase"
      style={{ left: x, top: y, width }}
    >
      {text}
    </Text>
  ));
}

function Details({
  id,
  children,
}: {
  id: string | null;
  children: ReactElement<{ className?: string }>;
}) {
  return id === null ? (
    children
  ) : (
    <ElementTooltip name={addressOf(id)} placed={false}>
      {children}
    </ElementTooltip>
  );
}

const withState = (label: string, state: 'selected' | 'related' | undefined) =>
  state === 'related' ? `${label}, concerned by the selection` : label;

export function CardNode({
  data,
  width = 0,
  height = 0,
}: NodeProps<DiagramNode>) {
  const { node } = data;
  const {
    state,
    warnings,
    notes,
    rules,
    change,
    changeColour,
    faded,
    dimmed,
    onClick,
  } = useCard(node);
  const { element } = node;
  const pattern = element?.pattern ?? null;
  const kind = KINDS[node.kind];
  const subtitle = kind.subtitle ?? patternLabelOf(pattern);
  const shape: CardShape =
    element !== null
      ? shapeOf(kindOf(element.id), pattern)
      : node.kind === 'actor' || node.kind === 'caller'
        ? 'pill'
        : 'box';
  const label = [
    node.label,
    kind.word,
    element !== null && pattern !== null ? patternLabelOf(pattern) : null,
    change !== 'unchanged' ? change : null,
    warnings > 0 ? counted(warnings, 'warning') : null,
    notes > 0 ? counted(notes, 'note') : null,
    rules !== null ? counted(rules, 'rule') : null,
  ]
    .filter((part) => part !== null)
    .join(', ');
  return (
    <>
      <HiddenHandle type="target" position={Position.Top} />
      <Details id={element === null ? null : element.id}>
        <UnstyledButton
          className={clsx(classes.card, cardShapeClass, faded && classes.faded)}
          data-kind={node.kind}
          data-element={element === null ? undefined : kindOf(element.id)}
          data-shape={shape}
          data-state={state}
          data-dimmed={dimmed || undefined}
          data-change={change}
          aria-pressed={state === 'selected'}
          aria-label={withState(label, state)}
          onClick={onClick}
        >
          {shape === 'bevel' && <BevelFace />}
          {shape === 'bevel' && state === 'related' && (
            <BevelRing width={width} height={height} />
          )}
          {element !== null && (
            <Box component="span" display="inline-flex" flex="none">
              <ChangeMark change={change} color={changeColour}>
                <KindIcon kind={kindOf(element.id)} pattern={pattern} />
              </ChangeMark>
            </Box>
          )}
          <Stack component="span" gap={0} miw={0} lh={1.2}>
            <Text
              component="span"
              inherit
              fz="sm"
              fw={700}
              truncate
              className={classes.name}
            >
              {node.label}
            </Text>
            {subtitle !== null && (
              <Text
                component="span"
                inherit
                fz="xs"
                className={classes.subtitle}
              >
                {subtitle}
              </Text>
            )}
          </Stack>
          {(warnings > 0 || notes > 0) && (
            <Box
              component="span"
              className={classes.marker}
              data-level={warnings > 0 ? 'warning' : 'note'}
              fz={13}
              fw={700}
              aria-hidden
            >
              {warnings > 0 ? '!' : 'i'}
            </Box>
          )}
          {rules !== null && (
            <Box
              component="span"
              className={classes.ruleCount}
              px={6}
              fz={11}
              lh="16px"
              aria-hidden
            >
              {counted(rules, 'rule')}
            </Box>
          )}
        </UnstyledButton>
      </Details>
      <HiddenHandle type="source" position={Position.Bottom} />
    </>
  );
}
