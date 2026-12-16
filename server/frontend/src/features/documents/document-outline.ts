export interface DocumentHeading {
  text: string;
  depth: number;
}

export interface DocumentLink {
  label: string;
  href: string;
}

const FENCE = /^\s*(```|~~~)/;
const HEADING = /^(#{1,6})[ \t]+(\S.*)$/;
const LINK = /\[([^[\]]+)\]\((https?:\/\/[^)\s]+)(?:\s+"[^"]*")?\)/g;
const BARE = /(?<![(<"\w])(https?:\/\/[^\s)>\]]+)/g;

function proseLines(markdown: string): string[] {
  let fenced = false;
  return markdown.split('\n').filter((line) => {
    if (FENCE.test(line)) {
      fenced = !fenced;
      return false;
    }
    return !fenced;
  });
}

const plain = (text: string) =>
  text
    .replace(/\[([^[\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .trim();

export function documentHeadings(
  markdown: string,
  deepest = 3,
): DocumentHeading[] {
  return proseLines(markdown).flatMap((line) => {
    const match = HEADING.exec(line.trimEnd());
    if (!match) return [];
    const depth = match[1]!.length;
    const text = plain(trimTrailing(match[2]!, '#'));
    return depth <= deepest && text ? [{ text, depth }] : [];
  });
}

export function headingSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

export function headingOfFragment(
  headings: DocumentHeading[],
  fragment: string,
): number | null {
  const wanted = fragment.replace(/^#/, '').toLowerCase();
  const seen = new Map<string, number>();
  for (const [index, heading] of headings.entries()) {
    const slug = headingSlug(heading.text);
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    if ((count === 0 ? slug : `${slug}-${count}`) === wanted) return index;
  }
  return null;
}

export function documentLinks(markdown: string): DocumentLink[] {
  const seen = new Map<string, DocumentLink>();
  for (const line of proseLines(markdown)) {
    const prose = line.replace(/`([^`]*)`/g, (_, code: string) =>
      /^https?:\/\/\S+$/.test(code.trim()) ? ` ${code.trim()} ` : '',
    );
    for (const [, label, href] of prose.matchAll(LINK)) {
      if (href && !seen.has(href))
        seen.set(href, { label: plain(label!), href });
    }
    for (const [href] of prose.replace(LINK, '').matchAll(BARE)) {
      const clean = trimTrailing(href, '.,;:');
      if (!seen.has(clean))
        seen.set(clean, { label: hostOf(clean), href: clean });
    }
  }
  return [...seen.values()];
}

function trimTrailing(text: string, chars: string): string {
  let end = text.length;
  while (end > 0 && chars.includes(text[end - 1]!)) end--;
  return text.slice(0, end).trimEnd();
}

function hostOf(href: string): string {
  try {
    return new URL(href).host;
  } catch {
    return href;
  }
}
