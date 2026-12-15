import { Outlet } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';

const Devtools = import.meta.env.DEV
  ? lazy(() => import('./devtools.tsx'))
  : null;

export function RootLayout() {
  return (
    <>
      <Outlet />
      {Devtools && (
        <Suspense fallback={null}>
          <Devtools />
        </Suspense>
      )}
    </>
  );
}
