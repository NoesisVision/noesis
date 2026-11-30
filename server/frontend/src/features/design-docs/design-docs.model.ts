import {
  IconAffiliate,
  IconBinaryTree2,
  IconFileDescription,
  IconPencilBolt,
  IconTarget,
} from '@tabler/icons-react';
import type { PageTone } from '#/shared/ui/icon-heading.tsx';

/**
 * The icon a design document is drawn with, wherever it is named: the sidebar,
 * a card in the list, the heading of the page that shows one. The domain owns
 * it so a view does not have to pick an icon for what it merely renders.
 */
export const DesignDocsIcon = IconPencilBolt;

/** The colour a design document's page and its tab are marked with. */
export const DESIGN_DOCS_TONE = 'violet' satisfies PageTone;

/**
 * The ways a design document is read, in the order every menu names them: its
 * overview, its requirements, its structure as a tree, and explored as a
 * diagram among what it touches.
 */
export const DESIGN_DOC_VIEWS = [
  'overview',
  'requirements',
  'model',
  'exploration',
] as const;
export type DesignDocViewName = (typeof DESIGN_DOC_VIEWS)[number];

/**
 * Each view's icon, wherever the view is named: on its tab, and on every
 * link in the overview that opens it. One icon per view, so a reader learns
 * where a link goes from the tab it goes to, not from a vocabulary of
 * element kinds. The requirements' is the need's own, which is what such a
 * link opens.
 */
export const DESIGN_DOC_VIEW_ICONS = {
  overview: IconFileDescription,
  model: IconBinaryTree2,
  requirements: IconTarget,
  exploration: IconAffiliate,
} as const satisfies Record<DesignDocViewName, unknown>;

/**
 * What each view is called wherever it is named. The model's tree reads as
 * the document's structure, so it is not mistaken for the exploration, which
 * draws the same model; its address keeps the name `model`.
 */
export const DESIGN_DOC_VIEW_LABELS = {
  overview: 'Overview',
  requirements: 'Requirements',
  model: 'Structure',
  exploration: 'Exploration',
} as const satisfies Record<DesignDocViewName, string>;

export const isDesignDocView = (value: unknown): value is DesignDocViewName =>
  (DESIGN_DOC_VIEWS as readonly unknown[]).includes(value);

/**
 * What the address says about how a design document is being read: as which
 * view, which element is in hand, and what is being looked for. All are
 * optional — a page without a view opens on the overview, one that names an
 * element in the model without a view opens on the model, as every link to an
 * element did before the overview was a view, and a link that names an
 * element the document no longer has falls back to the top of the tree.
 *
 * Each view keeps its own place: `node` and `q` are the model's, `entry` and
 * `entryQ` the requirements', so switching from one to another and back
 * returns to where the reader was in each.
 */
export interface DesignDocSearch {
  view?: DesignDocViewName | undefined;
  node?: string | undefined;
  q?: string | undefined;
  /** The row of the requirements tree in hand: a need, a rule under one, a group. */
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

/** The view an address opens: the one it names, else the model for an element in hand, else the overview. */
export const readingView = (search: DesignDocSearch): DesignDocViewName =>
  search.view ?? (search.node === undefined ? 'overview' : 'model');
