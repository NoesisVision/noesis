import {
  IconAffiliate,
  IconArrowBackUp,
  IconChevronDown,
  IconDots,
  IconPencil,
  IconPlus,
  IconSparkles,
  IconStack2,
  IconTrash,
} from '@tabler/icons-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Menu } from '#/shared/design-system/menu.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import type { Slice } from '../../system-model-exploration.ts';
import { VIEW_NAME_LENGTH } from '../../views.model.ts';
import { SLICE_ICONS } from './slice-icons.ts';
import classes from './slices-box.module.css';

export interface SlicesBoxProps {
  slices: readonly Slice[];
  viewsOf: 'system-model' | 'design-doc';
  open: string | null;
  expanded: boolean;
  editing: string | null;
  focusOpen: boolean;
  onExpanded: (expanded: boolean) => void;
  onOpen: (id: string | null, byKeys: boolean) => void;
  onNew: () => void;
  onEdit: (id: string | null) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}

const VIEWS_HEADING = {
  'system-model': 'System model views',
  'design-doc': 'Design doc views',
} as const;

export function SlicesBox(props: SlicesBoxProps) {
  const { slices, open, expanded, focusOpen, onExpanded, onOpen, onNew } =
    props;
  const list = useId();
  const host = useRef<HTMLFieldSetElement>(null);
  const shown = slices.find(({ id }) => id === open);
  const own = slices.filter(({ kind }) => kind === 'view');
  const ofModel = slices.filter(({ kind }) => kind !== 'view');
  const label = expanded
    ? 'Collapse layers and views'
    : `Show layers and views (${shown?.name ?? 'Main'} shown)`;
  useEffect(() => {
    if (focusOpen)
      host.current
        ?.querySelector<HTMLElement>('[aria-current]')
        ?.focus({ preventScroll: true });
  }, [focusOpen]);
  useEffect(() => {
    host.current
      ?.querySelector('[data-open]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [open]);
  const onKeyDown = (event: KeyboardEvent<HTMLFieldSetElement>) => {
    if (!(event.target instanceof HTMLElement)) return;
    if (!event.target.matches('[data-slice]')) return;
    const rows = [
      ...event.currentTarget.querySelectorAll<HTMLElement>('[data-slice]'),
    ];
    const at = rows.indexOf(event.target);
    const to = {
      ArrowDown: at + 1,
      ArrowUp: at - 1,
      Home: 0,
      End: rows.length - 1,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    rows[(to + rows.length) % rows.length]?.focus();
  };
  return (
    <Box
      className={`nowheel nopan ${classes.box}`}
      data-expanded={expanded || undefined}
    >
      <Tooltip label={label} disabled={expanded} position="right">
        <UnstyledButton
          className={classes.head}
          aria-label={label}
          aria-expanded={expanded}
          aria-controls={list}
          onClick={() => onExpanded(!expanded)}
        >
          <IconStack2 size={16} stroke={1.6} aria-hidden />
          <span>Layers and views</span>
          <IconChevronDown
            className={classes.chevron}
            size={14}
            stroke={1.6}
            aria-hidden
          />
        </UnstyledButton>
      </Tooltip>
      <Box
        ref={host}
        id={list}
        component="fieldset"
        aria-label="Layers and views"
        className={classes.fold}
        inert={!expanded}
        onKeyDown={onKeyDown}
      >
        <Box className={classes.foldIn}>
          <Box className={classes.list}>
            <Box className={classes.row} data-open={open === null || undefined}>
              <UnstyledButton
                data-slice
                className={classes.name}
                aria-current={open === null ? 'true' : undefined}
                onClick={(event) => onOpen(null, event.detail === 0)}
              >
                <IconAffiliate size={14} stroke={1.6} aria-hidden />
                <span>Main</span>
              </UnstyledButton>
            </Box>
            {ofModel.length > 0 && (
              <Text component="h3" className={classes.heading}>
                From the model
              </Text>
            )}
            {ofModel.map((slice) => (
              <SliceRow key={slice.id} slice={slice} {...props} />
            ))}
            {own.length > 0 && (
              <Text component="h3" className={classes.heading}>
                {VIEWS_HEADING[props.viewsOf]}
              </Text>
            )}
            {own.map((slice) => (
              <SliceRow key={slice.id} slice={slice} {...props} />
            ))}
          </Box>
          <Box className={classes.foot}>
            <UnstyledButton data-slice className={classes.add} onClick={onNew}>
              <IconPlus size={14} stroke={1.8} aria-hidden />
              New view
            </UnstyledButton>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

function SliceRow({
  slice,
  slices,
  open,
  editing,
  onOpen,
  onEdit,
  onRename,
  onDelete,
}: SlicesBoxProps & { slice: Slice }) {
  const { id, kind, name, modelName, by } = slice;
  const [menu, setMenu] = useState(false);
  const Icon = SLICE_ICONS[kind];
  const isOpen = open === id;
  const renamed = modelName !== null && modelName !== name;
  if (editing === id)
    return (
      <NameField
        slice={slice}
        taken={slices.filter((l) => l.id !== id).map((l) => l.name)}
        onDone={(next) => {
          if (next !== null && next !== name) onRename(id, next);
          onEdit(null);
          requestAnimationFrame(() =>
            document
              .getElementById(`slice-${id}`)
              ?.focus({ preventScroll: true }),
          );
        }}
      />
    );
  return (
    <Box
      className={classes.row}
      data-open={isOpen || undefined}
      data-menu={menu || undefined}
      onContextMenu={(event) => {
        event.preventDefault();
        setMenu(true);
      }}
    >
      <UnstyledButton
        data-slice
        id={`slice-${id}`}
        className={classes.name}
        title={renamed ? `${name} (${modelName} in the model)` : name}
        aria-current={isOpen ? 'true' : undefined}
        onClick={(event) => onOpen(id, event.detail === 0)}
        onDoubleClick={() => onEdit(id)}
        onKeyDown={(event) => {
          if (event.key === 'F2') onEdit(id);
          else if (
            (event.key === 'Delete' || event.key === 'Backspace') &&
            kind === 'view'
          ) {
            event.preventDefault();
            event.stopPropagation();
            onDelete(id);
          }
        }}
      >
        <Icon size={14} stroke={1.6} aria-hidden />
        <span>{name}</span>
        {by === 'agent' && (
          <span className={classes.mark} title="Made by the agent">
            <IconSparkles size={12} stroke={1.8} aria-hidden />
            <VisuallyHidden>Made by the agent</VisuallyHidden>
          </span>
        )}
      </UnstyledButton>
      <Menu
        opened={menu}
        onChange={setMenu}
        position="right-start"
        shadow="md"
        width={230}
      >
        <Menu.Target>
          <ActionIcon
            className={classes.more}
            variant="subtle"
            color="gray"
            size={20}
            radius={5}
            aria-label={`Actions for ${name}`}
          >
            <IconDots size={14} stroke={1.8} aria-hidden />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<IconPencil size={16} stroke={1.6} aria-hidden />}
            onClick={() => onEdit(id)}
          >
            Rename
          </Menu.Item>
          {renamed && (
            <Menu.Item
              leftSection={
                <IconArrowBackUp size={16} stroke={1.6} aria-hidden />
              }
              onClick={() => onRename(id, modelName)}
            >
              {`Back to “${modelName}”`}
            </Menu.Item>
          )}
          {kind === 'view' ? (
            <Menu.Item
              color="red"
              leftSection={<IconTrash size={16} stroke={1.6} aria-hidden />}
              onClick={() => onDelete(id)}
            >
              Delete
            </Menu.Item>
          ) : (
            <Menu.Label>Part of the model, so it can’t be deleted.</Menu.Label>
          )}
        </Menu.Dropdown>
      </Menu>
    </Box>
  );
}

function NameField({
  slice,
  taken,
  onDone,
}: {
  slice: Slice;
  taken: readonly string[];
  onDone: (name: string | null) => void;
}) {
  const [value, setValue] = useState(slice.name);
  const field = useRef<HTMLInputElement>(null);
  const problem = useId();
  const done = useRef(false);
  const name = value.trim();
  const clash = taken.some((each) => each.toLowerCase() === name.toLowerCase());
  const Icon = SLICE_ICONS[slice.kind];
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.select();
      field.current?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const finish = (next: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(next);
  };
  return (
    <Box className={classes.editing}>
      <Box className={classes.row} data-editing data-clash={clash || undefined}>
        <Icon size={14} stroke={1.6} aria-hidden />
        <input
          ref={field}
          id="view-name"
          aria-label="Name"
          aria-invalid={clash}
          aria-describedby={clash ? problem : undefined}
          value={value}
          maxLength={VIEW_NAME_LENGTH}
          autoComplete="off"
          onChange={(event) => setValue(event.currentTarget.value)}
          onBlur={() => finish(clash || name === '' ? null : name)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === 'Enter' && !clash && name !== '') finish(name);
            if (event.key === 'Escape') finish(null);
          }}
        />
      </Box>
      {clash && (
        <Text id={problem} role="alert" className={classes.problem}>
          This name is taken
        </Text>
      )}
    </Box>
  );
}
