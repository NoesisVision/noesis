import {
  IconAffiliate,
  IconBinaryTree2,
  IconFileDescription,
  IconPencilBolt,
  IconTarget,
} from '@tabler/icons-react';
import type { PageTone } from '#/shared/ui/icon-heading.tsx';

export const DesignDocsIcon = IconPencilBolt;

export const DESIGN_DOCS_TONE = 'violet' satisfies PageTone;

export const DESIGN_DOC_VIEWS = [
  'overview',
  'requirements',
  'model',
  'exploration',
] as const;
export type DesignDocViewName = (typeof DESIGN_DOC_VIEWS)[number];

export const DESIGN_DOC_VIEW_ICONS = {
  overview: IconFileDescription,
  model: IconBinaryTree2,
  requirements: IconTarget,
  exploration: IconAffiliate,
} as const satisfies Record<DesignDocViewName, unknown>;

export const DESIGN_DOC_VIEW_LABELS = {
  overview: 'Overview',
  requirements: 'Requirements',
  model: 'Structure',
  exploration: 'Exploration',
} as const satisfies Record<DesignDocViewName, string>;

export const isDesignDocView = (value: unknown): value is DesignDocViewName =>
  (DESIGN_DOC_VIEWS as readonly unknown[]).includes(value);

export interface DesignDocSearch {
  view?: DesignDocViewName | undefined;
  node?: string | undefined;
  q?: string | undefined;
  entry?: string | undefined;
  entryQ?: string | undefined;
}

const word = (value: unknown) =>
  typeof value === 'string' && value !== '' ? value : undefined;

const viewOf = (value: unknown) => (isDesignDocView(value) ? value : undefined);

export const designDocSearch = (
  search: Record<string, unknown>,
): DesignDocSearch => ({
  view: viewOf(search.view),
  node: word(search.node),
  q: word(search.q),
  entry: word(search.entry),
  entryQ: word(search.entryQ),
});

export const readingView = (search: DesignDocSearch): DesignDocViewName =>
  search.view ?? (search.node === undefined ? 'overview' : 'model');
