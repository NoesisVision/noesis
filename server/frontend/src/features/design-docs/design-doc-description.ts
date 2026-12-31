import { isDecision, isProblem } from '#/shared/model/element-id.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { requirementPathOf } from './design-doc-requirements.ts';

/** Parentheses with up to two more levels inside, as an overload's parameter types have them. */
const parenthesized = (excluded: string) =>
  String.raw`\((?:[^()${excluded}]|\((?:[^()${excluded}]|\([^()${excluded}]*\))*\))*\)`;

/** An id may hold `>` and parentheses itself: `operator >`, `Add(List<int>)`. */
const BRACKETED = String.raw`<noesis:((?:[^()>\n]|>(?!\))|${parenthesized(String.raw`\n`)})+|[^>\n]+)>`;
const BARE = String.raw`noesis:((?:[^()\s]|${parenthesized(String.raw`\s`)})+|[^)\s]+)`;

/** A label may hold brackets in pairs: `Add(Line[])`. */
const LABEL = String.raw`(?:[^[\]]|\[[^[\]]*\])*`;

const DESCRIPTION_LINK = new RegExp(
  String.raw`\[(${LABEL})\]\((?:${BRACKETED}|${BARE})\)`,
  'g',
);

interface DescriptionLink {
  label: string;
  target: string;
}

function* linksIn(markdown: string): Generator<DescriptionLink> {
  for (const [, label = '', bracketed, bare] of markdown.matchAll(
    DESCRIPTION_LINK,
  ))
    yield { label, target: decoded(bracketed ?? bare ?? '') };
}

function decoded(target: string): string {
  try {
    return decodeURIComponent(target);
  } catch (error) {
    if (error instanceof URIError) return target;
    throw error;
  }
}

export type DescriptionTarget =
  | { view: 'model'; node: string }
  | { view: 'requirements'; entry: string };

export const descriptionTargets =
  (rowOf: (id: string) => string | null, document: DesignDocumentInput) =>
  (target: string): DescriptionTarget | null => {
    if (isProblem(target) || isDecision(target)) {
      const entry = requirementPathOf(document, target);
      return entry === null ? null : { view: 'requirements', entry };
    }
    const row = rowOf(target);
    return row === null ? null : { view: 'model', node: row };
  };

export const readableDescription = (
  markdown: string,
  resolve: (target: string) => DescriptionTarget | null,
  page: string,
): string =>
  markdown.replaceAll(
    DESCRIPTION_LINK,
    (_, label: string, bracketed?: string, bare?: string) => {
      const opens = resolve(decoded(bracketed ?? bare ?? ''));
      return opens === null
        ? label
        : `[${label}](${hrefOf(page, opens)} "${capitalised(OPENS_IN[opens.view])}")`;
    },
  );

const capitalised = (text: string): string =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

export const OPENS_IN: Record<DescriptionTarget['view'], string> = {
  model: 'opens in Structure',
  requirements: 'opens in Requirements',
};

export function linkedViews(
  markdown: string,
  resolve: (target: string) => DescriptionTarget | null,
): DescriptionTarget['view'][] {
  const views = new Set(
    [...linksIn(markdown)].map(({ target }) => resolve(target)?.view),
  );
  return (['requirements', 'model'] as const).filter((view) => views.has(view));
}

export interface LinkedTarget {
  label: string;
  target: DescriptionTarget;
}

export function linkedTargets(
  markdown: string,
  resolve: (target: string) => DescriptionTarget | null,
): LinkedTarget[] {
  const seen = new Map<string, LinkedTarget>();
  for (const { label, target } of linksIn(markdown)) {
    const opens = resolve(target);
    if (opens !== null && !seen.has(target)) {
      seen.set(target, { label, target: opens });
    }
  }
  return [...seen.values()];
}

export function targetOfHref(
  href: string,
  page: string,
): DescriptionTarget | null {
  const url = new URL(href, page);
  const here = new URL(page);
  if (url.origin !== here.origin || url.pathname !== here.pathname) return null;
  const view = url.searchParams.get('view');
  const node = url.searchParams.get('node');
  if (view === 'model' && node !== null) return { view, node };
  const entry = url.searchParams.get('entry');
  if (view === 'requirements' && entry !== null) return { view, entry };
  return null;
}

function hrefOf(page: string, target: DescriptionTarget): string {
  const url = new URL(page);
  url.search = new URLSearchParams(
    target.view === 'model'
      ? { view: target.view, node: target.node }
      : { view: target.view, entry: target.entry },
  ).toString();
  url.hash = '';
  return url.href;
}
