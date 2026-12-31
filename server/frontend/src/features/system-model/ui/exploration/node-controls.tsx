import {
  IconEyeOff,
  IconArrowsLeftRight,
  IconContainer,
  IconHexagons,
  IconPlus,
  IconTimeline,
  IconX,
} from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Menu } from '#/shared/design-system/menu.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { IconParentFrame } from '#/shared/ui/icons/icons.ts';
import { entryCountOf } from '../../call-sequence.ts';
import { type DrawnElement } from '../../system-model-exploration.ts';
import { useCardActions } from './exploration-reading.ts';
import { keepInMenu, NodeMenuButton, ReachItems } from './reach-menu.tsx';
import {
  containsLabel,
  hiddenSlotsWord,
  showParentLabel,
  SLOT_GROUPS,
} from './reach-words.ts';
import { useThemedSurface } from './themes/diagram-theme-context.ts';
import { useLazyOpening } from './use-lazy-opening.ts';
import {
  hasSequence,
  useAdd,
  useMissing,
  useMissingParent,
} from './use-reaches.ts';
import classes from './exploration.module.css';

export function Contains({
  element,
  holds,
}: {
  element: DrawnElement;
  holds: boolean;
}) {
  const { id, name } = element;
  const contains = useMissing(id)?.find(({ each }) => each === 'contains');
  const [open, setOpen] = useState(false);
  const { mounted, opener } = useLazyOpening(open, setOpen);
  const surface = useThemedSurface('menu', `nowheel ${classes.reachMenu}`);
  if (contains === undefined) return null;
  const { missing } = contains;
  const label = containsLabel(name, missing.length);
  return (
    <>
      <UnstyledButton
        className={`nodrag nopan ${classes.contains}`}
        data-part="contains"
        data-frame={holds || undefined}
        data-kind={element.kind}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        {...opener}
      >
        <IconPlus size={12} stroke={2.4} aria-hidden />
      </UnstyledButton>
      {mounted && (
        <Menu
          opened={open}
          onChange={setOpen}
          position="bottom"
          shadow="md"
          withinPortal
          clickOutsideEvents={['pointerdown']}
        >
          <Menu.Target>
            <span aria-hidden className={classes.containsSpot} />
          </Menu.Target>
          <Menu.Dropdown {...surface} onContextMenu={keepInMenu}>
            <Menu.Label>Contains:</Menu.Label>
            <ReachItems id={id} reach="contains" missing={missing} />
          </Menu.Dropdown>
        </Menu>
      )}
    </>
  );
}

export function Remove({
  id,
  name,
  holds,
}: {
  id: string;
  name: string;
  holds: boolean;
}) {
  const {
    onShow,
    slotsHidden,
    onToggleSlots,
    calls,
    onSequence,
    onArchitecture,
    onRelations,
    boundaries,
    onBoundary,
    elements,
  } = useCardActions();
  const architected = elements.get(id)?.kind === 'module';
  const bounded = boundaries.has(id);
  const parent = useMissingParent(id);
  const showParent = useAdd(id, 'isPartOf');
  const hid = SLOT_GROUPS.filter((group) => slotsHidden[group].has(id));
  const sequenced = hasSequence(id, { calls });
  const entries = useMemo(
    () => (sequenced ? entryCountOf(calls, id) : 0),
    [sequenced, calls, id],
  );
  const entryWords = `${entries} entry point${entries === 1 ? '' : 's'}`;
  return (
    <div
      className={`nodrag nopan ${classes.corner}`}
      data-extra={
        [
          hid.length > 0,
          sequenced,
          true,
          architected,
          bounded,
          parent !== null,
        ].filter(Boolean).length
      }
    >
      <div className={classes.strip}>
        {hid.length > 0 && (
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            data-part="slots-hidden"
            aria-label={`Show ${hiddenSlotsWord(hid)} of ${name}`}
            data-tip={`Show ${hiddenSlotsWord(hid)}`}
            onClick={() => {
              for (const group of hid) onToggleSlots(id, group);
            }}
          >
            <IconEyeOff size={14} stroke={1.8} aria-hidden />
          </ActionIcon>
        )}
        {sequenced && (
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            data-part="sequence"
            aria-label={`Show the sequence of ${name}'s calls, from ${entryWords}`}
            data-tip={`Show sequence · ${entryWords}`}
            onClick={() => onSequence(id)}
          >
            <IconTimeline size={14} stroke={1.8} aria-hidden />
          </ActionIcon>
        )}
        <ActionIcon
          variant="subtle"
          color="gray"
          size="sm"
          data-part="relations"
          aria-label={`Show the relations of ${name}`}
          data-tip="Show relations"
          onClick={() => onRelations(id)}
        >
          <IconArrowsLeftRight size={14} stroke={1.8} aria-hidden />
        </ActionIcon>
        {architected && (
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            data-part="architecture"
            aria-label={`Show the architecture of ${name}`}
            data-tip="Show architecture"
            onClick={() => onArchitecture(id)}
          >
            <IconHexagons size={14} stroke={1.8} aria-hidden />
          </ActionIcon>
        )}
        {bounded && (
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            data-part="boundary"
            aria-label={`Show the boundary ${name} is in`}
            data-tip="Show boundary"
            onClick={() => onBoundary(id)}
          >
            <IconContainer size={14} stroke={1.8} aria-hidden />
          </ActionIcon>
        )}
        <NodeMenuButton id={id} name={name} holds={holds} />
        {parent !== null && (
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            data-part="parent"
            aria-label={`${showParentLabel(parent)} of ${name}, ${parent.name}`}
            data-tip={`${showParentLabel(parent)} · ${parent.name}`}
            onClick={() => showParent([parent.id])}
          >
            <IconParentFrame size={14} stroke={1.8} aria-hidden />
          </ActionIcon>
        )}
      </div>
      <div className={classes.strip}>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="sm"
          className={classes.remove}
          aria-label={
            holds
              ? `Remove ${name} and what it holds from the view`
              : `Remove ${name} from the view`
          }
          data-tip={holds ? 'Remove group' : 'Remove from the view'}
          onClick={() => onShow([id], false, id)}
        >
          <IconX size={14} stroke={1.8} aria-hidden />
        </ActionIcon>
      </div>
    </div>
  );
}
