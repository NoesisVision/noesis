import {
  IconArrowLeft,
  IconArrowRight,
  IconChevronRight,
} from '@tabler/icons-react';
import type { ReactNode } from 'react';
import {
  ChangeBadge,
  KindIcon,
  type OutlineChange,
} from '#/features/design-docs/element-reader.ts';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Modal } from '#/shared/design-system/modal.tsx';
import { SegmentedControl } from '#/shared/design-system/segmented-control.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { ThemeIcon } from '#/shared/design-system/theme-icon.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { MermaidViewer } from '#/shared/ui/mermaid-viewer.tsx';
import {
  type ExploredElement,
  kindWordOf,
} from '../../system-model-exploration.ts';
import {
  DIAGRAMS,
  type DiagramStop,
  iconOf,
  stopFor,
  stopNameOf,
  stopOf,
  useDiagramTrail,
} from './diagram-trail.tsx';
import classes from './diagram-dialog.module.css';

const capitalised = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

export function DiagramDialog({
  elements,
  changes,
  closeOnEscape,
  onClose,
  children,
}: {
  elements: ReadonlyMap<string, ExploredElement>;
  changes: ReadonlyMap<string, OutlineChange> | undefined;
  closeOnEscape: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const trail = useDiagramTrail();
  const stop = stopOf(trail.trail);
  if (stop === null) return null;
  const nameOf = (at: DiagramStop) =>
    capitalised(stopNameOf(at, elements).replace(/^the /, ''));
  return (
    <MermaidViewer
      name={nameOf(stop)}
      opened
      onClose={onClose}
      closeOnEscape={closeOnEscape}
      header={
        <TrailNav
          nameOf={nameOf}
          subjectOf={({ id }) => elements.get(id)?.name ?? id}
        />
      }
    >
      <SubjectRow stop={stop} elements={elements} changes={changes} />
      {children}
    </MermaidViewer>
  );
}

function TrailNav({
  nameOf,
  subjectOf,
}: {
  nameOf: (stop: DiagramStop) => string;
  subjectOf: (stop: DiagramStop) => string;
}) {
  const { trail, onGo } = useDiagramTrail();
  const before = trail.stops[trail.at - 1];
  const after = trail.stops[trail.at + 1];
  const back = before === undefined ? 'Back' : `Back to ${nameOf(before)}`;
  const forward =
    after === undefined ? 'Forward' : `Forward to ${nameOf(after)}`;
  return (
    <Group component="nav" aria-label="Diagram trail" gap={4} wrap="nowrap">
      <Tooltip label={back} position="bottom" disabled={before === undefined}>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="lg"
          className={classes.step}
          aria-label={back}
          disabled={before === undefined}
          onClick={() => onGo(trail.at - 1)}
        >
          <IconArrowLeft size={20} stroke={1.8} aria-hidden />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={forward} position="bottom" disabled={after === undefined}>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="lg"
          className={classes.step}
          aria-label={forward}
          disabled={after === undefined}
          onClick={() => onGo(trail.at + 1)}
        >
          <IconArrowRight size={20} stroke={1.8} aria-hidden />
        </ActionIcon>
      </Tooltip>
      <Group component="ol" gap={2} wrap="nowrap" className={classes.crumbs}>
        {trail.stops.map((each, index) => {
          const Icon = iconOf(each.kind);
          const name = nameOf(each);
          return (
            <Group
              component="li"
              // oxlint-disable-next-line react/no-array-index-key
              key={index}
              gap={2}
              wrap="nowrap"
              miw={0}
            >
              {index > 0 && (
                <IconChevronRight
                  size={12}
                  className={classes.separator}
                  aria-hidden
                />
              )}
              <Tooltip label={name} position="bottom">
                <UnstyledButton
                  className={classes.crumb}
                  data-current={index === trail.at || undefined}
                  data-later={index > trail.at || undefined}
                  aria-current={index === trail.at ? 'location' : undefined}
                  aria-label={name}
                  onClick={() => onGo(index)}
                >
                  <Icon size={16} stroke={1.8} aria-hidden />
                  <span className={classes.crumbName}>{subjectOf(each)}</span>
                </UnstyledButton>
              </Tooltip>
            </Group>
          );
        })}
      </Group>
    </Group>
  );
}

function SubjectRow({
  stop,
  elements,
  changes,
}: {
  stop: DiagramStop;
  elements: ReadonlyMap<string, ExploredElement>;
  changes: ReadonlyMap<string, OutlineChange> | undefined;
}) {
  const trail = useDiagramTrail();
  const subject = elements.get(stop.id);
  const container =
    subject?.container == null ? undefined : elements.get(subject.container);
  const change = changes?.get(stop.id);
  return (
    <Group justify="space-between" wrap="nowrap" gap="md">
      <Group gap="sm" wrap="nowrap" miw={0}>
        <ThemeIcon
          size={40}
          radius="md"
          variant="light"
          color="gray"
          aria-hidden
        >
          <KindIcon
            kind={subject?.kind ?? 'module'}
            pattern={subject?.pattern ?? undefined}
            size={22}
          />
        </ThemeIcon>
        <Modal.Title>
          <Text span fz="h3" fw={600} className={classes.title}>
            {subject?.name ?? stop.id}
          </Text>
        </Modal.Title>
        {subject !== undefined && (
          <Text size="sm" c="dimmed" truncate>
            {kindWordOf(subject)}
            {container === undefined ? '' : ` · in ${container.name}`}
          </Text>
        )}
        {change !== undefined && <ChangeBadge change={change} />}
      </Group>
      <SegmentedControl
        aria-label="Diagram"
        value={stop.kind}
        onChange={(value) => {
          const kind = DIAGRAMS.find((each) => each.kind === value)?.kind;
          const next =
            kind === undefined ? null : stopFor(kind, stop.id, trail);
          if (next !== null) trail.onOpen(next);
        }}
        data={DIAGRAMS.map(({ kind, label, Icon }) => ({
          value: kind,
          disabled: stopFor(kind, stop.id, trail) === null,
          label: (
            <Group gap={6} wrap="nowrap">
              <Icon size={16} stroke={1.8} aria-hidden />
              {label}
            </Group>
          ),
        }))}
      />
    </Group>
  );
}
