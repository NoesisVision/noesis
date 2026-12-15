import type { ReactNode } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Title } from '#/shared/design-system/title.tsx';
import type { PageTone } from '#/shared/ui/icon-heading.tsx';
import classes from './page-heading.module.css';

interface PageHeadingProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  meta?: ReactNode;
  tone?: PageTone;
}

export function PageHeading({ title, eyebrow, meta, tone }: PageHeadingProps) {
  return (
    <Box className={classes.heading} data-page-tone={tone}>
      {eyebrow !== undefined && (
        <Box className={classes.eyebrow}>
          <Box component="span" className={classes.dot} aria-hidden />
          <Box component="span" className={classes.kind}>
            {eyebrow}
          </Box>
          {!!meta && (
            <>
              <Box component="span" aria-hidden>
                ·
              </Box>
              <Box component="span">{meta}</Box>
            </>
          )}
        </Box>
      )}
      <Title order={1} className={classes.title}>
        {title}
      </Title>
    </Box>
  );
}
