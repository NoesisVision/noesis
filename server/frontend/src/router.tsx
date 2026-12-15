import { createRouter as createTanStackRouter } from '@tanstack/react-router';
import { routeTree } from '#/routeTree.gen';
import type { RouterContext } from '#/shared/query/query-client.tsx';
import { ErrorPanel } from '#/shared/ui/error-panel.tsx';
import { NotFoundPanel } from '#/shared/ui/not-found-panel.tsx';

export function getRouter(context: RouterContext) {
  return createTanStackRouter({
    routeTree,
    context,
    defaultErrorComponent: ErrorPanel,
    defaultNotFoundComponent: NotFoundPanel,
    notFoundMode: 'root',
    scrollRestoration: true,
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
