import { clsx } from 'clsx';
import { type MouseEvent, useCallback, useMemo } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Card } from '#/shared/design-system/card.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Title } from '#/shared/design-system/title.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import { MarkdownEditor } from '#/shared/ui/markdown-editor.tsx';
import { SideCard, SideRow, SideRows } from '#/shared/ui/side-card.tsx';
import {
  type DescriptionTarget,
  descriptionTargets,
  type LinkedTarget,
  linkedTargets,
  linkedViews,
  OPENS_IN,
  readableDescription,
  targetOfHref,
} from '../design-doc-description.ts';
import { partKeyOf } from '../design-doc-outline.ts';
import type { DesignDocDetail } from '../design-docs.api.ts';
import { DESIGN_DOC_VIEW_ICONS } from '../design-docs.model.ts';
import type { OutlineNode } from './model-tree/model-outline.ts';
import prose from '#/shared/ui/prose.module.css';
import classes from './design-doc-overview.module.css';

export function DesignDocOverview({
  detail,
  onOpen,
}: {
  detail: DesignDocDetail;
  onOpen: (target: DescriptionTarget) => void;
}) {
  const { document: doc, outline } = detail;
  const rows = useMemo(() => rowsById(outline), [outline]);
  const rowOf = useCallback((id: string) => rows.get(id) ?? null, [rows]);
  const resolve = useMemo(() => descriptionTargets(rowOf, doc), [rowOf, doc]);
  const page = pageAddress();
  const markdown = useMemo(
    () => readableDescription(doc.description, resolve, page),
    [doc.description, resolve, page],
  );
  const views = useMemo(
    () => linkedViews(doc.description, resolve),
    [doc.description, resolve],
  );
  const targets = useMemo(
    () => linkedTargets(doc.description, resolve),
    [doc.description, resolve],
  );
  const onClickCapture = (event: MouseEvent<HTMLElement>) => {
    if (!(event.target instanceof Element)) return;
    const href = event.target.closest('a')?.getAttribute('href');
    const target = href ? targetOfHref(href, page) : null;
    if (target === null || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    event.stopPropagation();
    onOpen(target);
  };

  return (
    <Box className={classes.pane}>
      <Box className={classes.layout}>
        <Card
          withBorder
          className={clsx(classes.body, prose.prose)}
          onClickCapture={onClickCapture}
        >
          <VisuallyHidden>
            <Title order={2}>Overview</Title>
          </VisuallyHidden>
          {doc.description.trim() === '' ? (
            <Text c="dimmed" size="sm">
              This design has no overview yet.
            </Text>
          ) : (
            <MarkdownEditor markdown={markdown} readOnly />
          )}
        </Card>
        {views.length > 0 && (
          <Stack
            component="aside"
            aria-label="Linked from the overview"
            gap={14}
            className={classes.aside}
          >
            <LinkLegend views={views} />
            {views.map((view) => (
              <LinkedList
                key={view}
                view={view}
                targets={targets.filter(({ target }) => target.view === view)}
                onOpen={onOpen}
              />
            ))}
          </Stack>
        )}
      </Box>
    </Box>
  );
}

function LinkLegend({ views }: { views: DescriptionTarget['view'][] }) {
  return (
    <SideCard title="Links">
      <Group gap={6}>
        {views.map((view) => {
          const Icon = DESIGN_DOC_VIEW_ICONS[view];
          return (
            <Box
              key={view}
              component="span"
              className={classes.chip}
              data-view={view}
            >
              <Icon size={12} stroke={2} aria-hidden />
              {OPENS_IN[view]}
            </Box>
          );
        })}
      </Group>
    </SideCard>
  );
}

const LIST_TITLE: Record<DescriptionTarget['view'], string> = {
  model: 'Model elements',
  requirements: 'Requirements',
};

function LinkedList({
  view,
  targets,
  onOpen,
}: {
  view: DescriptionTarget['view'];
  targets: LinkedTarget[];
  onOpen: (target: DescriptionTarget) => void;
}) {
  const Icon = DESIGN_DOC_VIEW_ICONS[view];
  return (
    <SideCard title={LIST_TITLE[view]} count={targets.length}>
      <SideRows>
        {targets.map(({ label, target }) => (
          <SideRow
            key={target.view === 'model' ? target.node : target.entry}
            data-view={view}
            icon={<Icon size={14} stroke={1.8} aria-hidden />}
            label={label}
            onClick={() => onOpen(target)}
          />
        ))}
      </SideRows>
    </SideCard>
  );
}

function pageAddress(): string {
  const location = globalThis.window?.location;
  return location
    ? `${location.origin}${location.pathname}`
    : 'http://localhost/';
}

function rowsById(outline: readonly OutlineNode[]): Map<string, string> {
  const rows = new Map<string, string>();
  for (const node of outline) {
    const id =
      node.kind === 'rule' || node.kind === 'scenario'
        ? partKeyOf(node)
        : node.elementId;
    if (id !== null && !rows.has(id)) rows.set(id, node.path);
  }
  return rows;
}
