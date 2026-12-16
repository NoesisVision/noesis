import { type ReactNode, useEffect, useState } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import type { PageTone } from '#/shared/ui/icon-heading.tsx';
import { PageHeading } from '#/shared/ui/page-heading.tsx';
import classes from './reading-pane.module.css';

interface ReadingPaneProps {
  title: ReactNode;
  meta?: ReactNode;
  tone?: PageTone;
  eyebrow: ReactNode;
  children: ReactNode;
}

export function useScrolledUnder(): boolean {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const read = () =>
      setScrolled(
        Math.max(
          document.scrollingElement?.scrollTop ?? 0,
          document.fullscreenElement?.scrollTop ?? 0,
        ) > 0,
      );

    read();
    document.addEventListener('scroll', read, { capture: true, passive: true });
    document.addEventListener('fullscreenchange', read);
    return () => {
      document.removeEventListener('scroll', read, { capture: true });
      document.removeEventListener('fullscreenchange', read);
    };
  }, []);

  return scrolled;
}

export function ReadingPane({
  title,
  meta,
  tone,
  eyebrow,
  children,
}: ReadingPaneProps) {
  const stuck = useScrolledUnder();

  return (
    <Box component="article" className={classes.surface}>
      <Box className={classes.header} data-stuck={stuck || undefined}>
        <Box className={classes.headerColumn}>
          <PageHeading
            title={title}
            eyebrow={eyebrow}
            meta={meta}
            tone={tone}
          />
        </Box>
      </Box>
      <Box className={classes.column}>{children}</Box>
    </Box>
  );
}
