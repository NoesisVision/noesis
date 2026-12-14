import type { RouteIds } from '@tanstack/react-router';
import type { routeTree } from '#/routeTree.gen.ts';

export type AppRouteIds = RouteIds<typeof routeTree>;

const SHELL_ROUTE_ID = '/_shell';

export const OVERVIEW_ROUTE_ID =
  `${SHELL_ROUTE_ID}/changes/$changeId` satisfies AppRouteIds;
export const DOCUMENTS_ROUTE_ID =
  `${SHELL_ROUTE_ID}/changes/$changeId/documents` satisfies AppRouteIds;
export const DESIGN_DOCS_ROUTE_ID =
  `${SHELL_ROUTE_ID}/changes/$changeId/design-docs` satisfies AppRouteIds;
export const SYSTEM_MODEL_ROUTE_ID =
  `${SHELL_ROUTE_ID}/system-model` satisfies AppRouteIds;
export const DESIGN_BUFFER_ROUTE_ID =
  `${SHELL_ROUTE_ID}/design-buffer` satisfies AppRouteIds;
export const WIKI_ROUTE_ID = `${SHELL_ROUTE_ID}/wiki` satisfies AppRouteIds;
export const DEV_TOOLS_ROUTE_ID =
  `${SHELL_ROUTE_ID}/dev-tools` satisfies AppRouteIds;
