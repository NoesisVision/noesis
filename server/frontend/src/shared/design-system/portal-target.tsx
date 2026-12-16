import { MantineThemeProvider } from '@mantine/core';
import { type ReactNode, useMemo } from 'react';

export function PortalTarget({
  target,
  children,
}: {
  target: string | null;
  children: ReactNode;
}) {
  const theme = useMemo(
    () =>
      target === null
        ? {}
        : { components: { Portal: { defaultProps: { target } } } },
    [target],
  );
  return <MantineThemeProvider theme={theme}>{children}</MantineThemeProvider>;
}
