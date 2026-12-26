import {
  IconDots,
  IconEye,
  IconEyeOff,
  IconPlus,
  IconTimeline,
  IconArrowsLeftRight,
  IconContainer,
  IconHexagons,
} from '@tabler/icons-react';
import { type MouseEvent, useState } from 'react';
import { KindIcon } from '#/features/design-docs/element-reader.ts';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Menu } from '#/shared/design-system/menu.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { IconAutoPlace, IconParentFrame } from '#/shared/ui/icons/icons.ts';
import {
  CHAIN_DEPTH,
  type ChainReach,
  groupLabelOf,
  isSlotReach,
  type Reach,
  relationOfChain,
} from '../../system-model-exploration.ts';
import { type DiagramKind, DiagramItems } from './diagram-trail.tsx';
import { useCardActions } from './exploration-reading.ts';
import type { CanvasPoint } from './place-locally.ts';
import {
  REACH_ACTION,
  reorderLabel,
  showParentLabel,
  SLOT_GROUP_WORD,
} from './reach-words.ts';
import { useThemedSurface } from './themes/diagram-theme-context.ts';
import { useLazyOpening } from './use-lazy-opening.ts';
import {
  hasNodeMenu,
  hasSequence,
  useAdd,
  useChains,
  useMissing,
  useMissingParent,
} from './use-reaches.ts';
import classes from './exploration.module.css';

export function ReachItems({
  id,
  reach,
  missing,
  at = null,
}: {
  id: string;
  reach: Reach;
  missing: string[];
  at?: CanvasPoint | null;
}) {
  const { elements } = useCardActions();
  const add = useAdd(id, reach, at);
  return (
    <>
      {missing.length > 1 && (
        <>
          <Menu.Item
            leftSection={<IconPlus size={14} stroke={1.8} aria-hidden />}
            onClick={() => add(missing)}
          >
            {`Add all ${missing.length}`}
          </Menu.Item>
          <Menu.Divider />
        </>
      )}
      {missing.map((other) => {
        const element = elements.get(other);
        if (element === undefined) return null;
        return (
          <Menu.Item
            key={other}
            leftSection={
              <KindIcon
                kind={element.kind}
                pattern={element.pattern}
                size={16}
              />
            }
            onClick={() => add([other])}
          >
            <Text component="span" fz="sm" display="block" truncate>
              {element.name}
            </Text>
            <Text
              component="span"
              fz="xs"
              display="block"
              c="var(--noesis-secondary-text)"
            >
              {groupLabelOf(element.pattern ?? element.kind)}
            </Text>
          </Menu.Item>
        );
      })}
    </>
  );
}

export const keepInMenu = (event: MouseEvent) => {
  event.preventDefault();
  event.stopPropagation();
};

function ChainEntry({
  id,
  reach,
  missing,
}: {
  id: string;
  reach: ChainReach;
  missing: string[];
}) {
  const { onShow, onDraw } = useCardActions();
  return (
    <Menu.Item
      onClick={() => {
        onDraw(relationOfChain(reach));
        onShow(missing, true, id, false, undefined, isSlotReach(reach));
      }}
    >
      {`${REACH_ACTION[reach]}: ${missing.length}`}
    </Menu.Item>
  );
}

const REORDER_FALLBACK = 'Reorder';

const PICTURES: readonly DiagramKind[] = ['flow', 'variants'];

export function NodeMenuDropdown({
  id,
  name,
  holds,
  at = null,
}: {
  id: string;
  name: string;
  holds: boolean;
  at?: CanvasPoint | null;
}) {
  const actions = useCardActions();
  const { onArrange, elements, slotGroups, slotsHidden, onToggleSlots } =
    actions;
  const sequence = hasSequence(id, actions) ? actions.onSequence : null;
  const groups = slotGroups.get(id) ?? [];
  const missing = (useMissing(id) ?? []).filter(
    ({ each }) => each !== 'isPartOf',
  );
  const parent = useMissingParent(id);
  const showParent = useAdd(id, 'isPartOf');
  const chains = useChains(id);
  const element = elements.get(id);
  const surface = useThemedSurface('menu', `nowheel ${classes.nodeMenu}`);
  return (
    <Menu.Dropdown {...surface} onContextMenu={keepInMenu}>
      <Menu.Label className={classes.nodeMenuTitle}>{name}</Menu.Label>
      {holds && (
        <>
          <Menu.Divider />
          <Menu.Item
            leftSection={<IconAutoPlace size={14} stroke={1.8} aria-hidden />}
            onClick={() => onArrange(id)}
          >
            {element === undefined ? REORDER_FALLBACK : reorderLabel(element)}
          </Menu.Item>
        </>
      )}
      {groups.length > 0 && (
        <>
          <Menu.Divider />
          {groups.map((group) => {
            const hidden = slotsHidden[group].has(id);
            const Icon = hidden ? IconEye : IconEyeOff;
            return (
              <Menu.Item
                key={group}
                leftSection={<Icon size={14} stroke={1.8} aria-hidden />}
                onClick={() => onToggleSlots(id, group)}
              >
                {`${hidden ? 'Show' : 'Hide'} ${SLOT_GROUP_WORD[group]}`}
              </Menu.Item>
            );
          })}
        </>
      )}
      {sequence !== null && (
        <>
          <Menu.Divider />
          <Menu.Item
            leftSection={<IconTimeline size={14} stroke={1.8} aria-hidden />}
            onClick={() => sequence(id)}
          >
            Show sequence
          </Menu.Item>
        </>
      )}
      <Menu.Divider />
      <Menu.Item
        leftSection={<IconArrowsLeftRight size={14} stroke={1.8} aria-hidden />}
        onClick={() => actions.onRelations(id)}
      >
        Show relations
      </Menu.Item>
      {element?.kind === 'module' && (
        <Menu.Item
          leftSection={<IconHexagons size={14} stroke={1.8} aria-hidden />}
          onClick={() => actions.onArchitecture(id)}
        >
          Show architecture
        </Menu.Item>
      )}
      {actions.boundaries.has(id) && (
        <Menu.Item
          leftSection={<IconContainer size={14} stroke={1.8} aria-hidden />}
          onClick={() => actions.onBoundary(id)}
        >
          Show boundary
        </Menu.Item>
      )}
      <DiagramItems id={id} kinds={PICTURES} />
      {parent !== null && (
        <>
          <Menu.Divider />
          <Menu.Item
            leftSection={<IconParentFrame size={14} stroke={1.8} aria-hidden />}
            onClick={() => showParent([parent.id])}
          >
            {showParentLabel(parent)}
          </Menu.Item>
        </>
      )}
      <Menu.Divider />
      {(missing.length > 0 || chains.length === 0) && (
        <Menu.Label>Add</Menu.Label>
      )}
      {missing.length === 0 && chains.length === 0 && (
        <Menu.Item disabled>Nothing more to add</Menu.Item>
      )}
      {missing.map(({ each, missing: them }) => (
        <NodeMenuEntry key={each} id={id} reach={each} missing={them} at={at} />
      ))}
      {chains.length > 0 && element !== undefined && (
        <>
          {missing.length > 0 && <Menu.Divider />}
          <Menu.Label>
            {`Follow up to the next ${groupLabelOf(element.pattern ?? element.kind)}, ${CHAIN_DEPTH} steps at most`}
          </Menu.Label>
          {chains.map(({ each, missing: them }) => (
            <ChainEntry key={each} id={id} reach={each} missing={them} />
          ))}
        </>
      )}
    </Menu.Dropdown>
  );
}

function NodeMenuEntry({
  id,
  reach,
  missing,
  at,
}: {
  id: string;
  reach: Reach;
  missing: string[];
  at: CanvasPoint | null;
}) {
  const surface = useThemedSurface('menu', `nowheel ${classes.reachMenu}`);
  return (
    <Menu.Sub>
      <Menu.Sub.Target>
        <Menu.Sub.Item>
          {`${REACH_ACTION[reach]}: ${missing.length}`}
        </Menu.Sub.Item>
      </Menu.Sub.Target>
      <Menu.Sub.Dropdown {...surface}>
        <ReachItems id={id} reach={reach} missing={missing} at={at} />
      </Menu.Sub.Dropdown>
    </Menu.Sub>
  );
}

function useHasNodeMenu(id: string, holds: boolean) {
  return hasNodeMenu(id, holds, useCardActions());
}

export const NODE_MENU = {
  shadow: 'md',
  withinPortal: true,
  position: 'bottom-start',
  clickOutsideEvents: ['pointerdown'] as string[],
} as const;

export function NodeMenuButton({
  id,
  name,
  holds,
}: {
  id: string;
  name: string;
  holds: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { mounted, opener } = useLazyOpening(open, setOpen);
  if (!useHasNodeMenu(id, holds)) return null;
  return (
    <>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="sm"
        aria-label={`More for ${name}`}
        data-tip="All actions · also on right-click"
        aria-haspopup="menu"
        aria-expanded={open}
        {...opener}
      >
        <IconDots size={14} stroke={1.8} aria-hidden />
      </ActionIcon>
      {mounted && (
        <Menu opened={open} onChange={setOpen} {...NODE_MENU}>
          <Menu.Target>
            <span aria-hidden className={classes.opening} />
          </Menu.Target>
          <NodeMenuDropdown id={id} name={name} holds={holds} />
        </Menu>
      )}
    </>
  );
}
