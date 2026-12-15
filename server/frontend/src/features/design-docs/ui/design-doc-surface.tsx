import type { ReactNode } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { PageHeading } from '#/shared/ui/page-heading.tsx';
import { useScrolledUnder } from '#/shared/ui/reading-pane.tsx';
import type { DesignDocDetail } from '../design-docs.api.ts';
import { DESIGN_DOCS_TONE } from '../design-docs.model.ts';
import classes from './design-doc-surface.module.css';

export function DesignDocSurface({
  document,
  switcher,
  centred = false,
  children,
}: {
  document: DesignDocDetail['document'];
  switcher?: ReactNode;
  centred?: boolean;
  children: ReactNode;
}) {
  const stuck = useScrolledUnder();
  return (
    <Box
      component="article"
      className={classes.surface}
      data-centred={centred || undefined}
    >
      <Group
        justify="space-between"
        className={classes.header}
        data-centred={centred || undefined}
        data-stuck={(centred && stuck) || undefined}
      >
        <Box className={classes.title}>
          <PageHeading
            title={document.name}
            tone={DESIGN_DOCS_TONE}
            eyebrow="Design doc"
            meta={document.implemented ? 'Implemented' : 'Draft'}
          />
        </Box>
        <Group gap="sm" wrap="nowrap" className={classes.controls}>
          {switcher}
        </Group>
      </Group>
      {children}
    </Box>
  );
}
