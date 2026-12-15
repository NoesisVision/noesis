import {
  IconBook2,
  IconLayoutDashboard,
  IconStack2,
  IconTopologyStar3,
  IconTools,
} from '@tabler/icons-react';
import {
  DESIGN_DOCS_TONE,
  DesignDocsIcon,
} from '#/features/design-docs/design-docs.model.ts';
import {
  DOCUMENTS_TONE,
  DocumentsIcon,
} from '#/features/documents/documents.model.ts';
import type { FileRouteTypes } from '#/routeTree.gen.ts';
import {
  type AppRouteIds,
  DESIGN_BUFFER_ROUTE_ID,
  DESIGN_DOCS_ROUTE_ID,
  DEV_TOOLS_ROUTE_ID,
  DOCUMENTS_ROUTE_ID,
  OVERVIEW_ROUTE_ID,
  SYSTEM_MODEL_ROUTE_ID,
  WIKI_ROUTE_ID,
} from '#/shared/routing/route-ids.ts';
import type { IconComponent, PageTone } from '#/shared/ui/icon-heading.tsx';

export const ACTIVE_OPTIONS = { exact: true, includeSearch: false } as const;

export interface NavItem {
  to: FileRouteTypes['fullPaths'];
  routeId: AppRouteIds;
  label: string;
  description?: string;
  icon: IconComponent;
  tone: PageTone;
  exact?: boolean;
  disabled?: boolean;
}

const OVERVIEW_NAV = {
  to: '/changes/$changeId',
  routeId: OVERVIEW_ROUTE_ID,
  label: 'Overview',
  description: 'Status, scope and what happened last',
  icon: IconLayoutDashboard,
  tone: 'gray',
  exact: true,
} satisfies NavItem;

export const DOCUMENTS_NAV = {
  to: '/changes/$changeId/documents',
  routeId: DOCUMENTS_ROUTE_ID,
  label: 'Documents',
  description: 'Imported material that informs the change',
  icon: DocumentsIcon,
  tone: DOCUMENTS_TONE,
  exact: true,
} satisfies NavItem;

export const DESIGN_DOCS_NAV = {
  to: '/changes/$changeId/design-docs',
  routeId: DESIGN_DOCS_ROUTE_ID,
  label: 'Design docs',
  description: 'The design documents of this change',
  icon: DesignDocsIcon,
  tone: DESIGN_DOCS_TONE,
  exact: true,
} satisfies NavItem;

const WIKI_NAV = {
  to: '/wiki',
  routeId: WIKI_ROUTE_ID,
  label: 'Wiki',
  description: 'What is known about the project',
  icon: IconBook2,
  tone: 'gray',
  disabled: true,
} satisfies NavItem;

const SYSTEM_MODEL_NAV = {
  to: '/system-model',
  routeId: SYSTEM_MODEL_ROUTE_ID,
  label: 'System model',
  description: 'What the code is made of',
  icon: IconTopologyStar3,
  tone: 'brand',
} satisfies NavItem;

const DESIGN_BUFFER_NAV = {
  to: '/design-buffer',
  routeId: DESIGN_BUFFER_ROUTE_ID,
  label: 'Design buffer',
  description: 'Designs not yet in the system model',
  icon: IconStack2,
  tone: 'gray',
  disabled: true,
} satisfies NavItem;

const DEV_TOOLS_NAV = {
  to: '/dev-tools',
  routeId: DEV_TOOLS_ROUTE_ID,
  label: 'Dev tools',
  description: 'For internal use',
  icon: IconTools,
  tone: 'gray',
} satisfies NavItem;

export const APP_PUBLIC_NAV = {
  changes: [OVERVIEW_NAV, DOCUMENTS_NAV, DESIGN_DOCS_NAV],
  documentation: [WIKI_NAV, SYSTEM_MODEL_NAV, DESIGN_BUFFER_NAV],
  devTools: [DEV_TOOLS_NAV],
} satisfies {
  changes: NavItem[];
  documentation: NavItem[];
  devTools: NavItem[];
};
