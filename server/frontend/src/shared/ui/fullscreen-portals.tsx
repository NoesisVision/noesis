import type { ReactNode } from 'react';
import { PortalTarget } from '#/shared/design-system/portal-target.tsx';
import { useFullscreenRoot } from './use-fullscreen-root.ts';

export function FullscreenPortals({ children }: { children: ReactNode }) {
  const root = useFullscreenRoot();
  return (
    <PortalTarget target={root === null ? null : ':fullscreen'}>
      {children}
    </PortalTarget>
  );
}
