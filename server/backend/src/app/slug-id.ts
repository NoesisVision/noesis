import { z } from 'zod';

const MAX_LENGTH = 64;
const DATE_PREFIX_LENGTH = 11;
const TRANSLITERATIONS: Record<string, string> = {
  ł: 'l',
  ß: 'ss',
  ø: 'o',
  æ: 'ae',
  œ: 'oe',
  đ: 'd',
  ð: 'd',
  þ: 'th',
  ı: 'i',
};
const DATE = z.core.regexes.date.source.slice(1, -1);
const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
const ID_PATTERN = new RegExp(`^${DATE}-${SLUG}$`);

export function slugIdSchema(subject: string) {
  return z
    .string()
    .max(MAX_LENGTH, `Invalid ${subject} id: at most ${MAX_LENGTH} characters`)
    .regex(
      ID_PATTERN,
      `Invalid ${subject} id: expected e.g. '2026-09-24-payment-retry'`,
    )
    .describe(
      `A ${subject}'s id: its creation date, then its title as lower-case kebab-case, e.g. '2026-09-24-payment-retry'. Names its file.`,
    );
}

export function* slugIdCandidates(
  title: string,
  date: string,
): Generator<string, never> {
  yield `${date}-${slugOf(title, '')}`;
  for (let n = 2; ; n++) {
    yield `${date}-${slugOf(title, `-${n}`)}`;
  }
}

function slugOf(title: string, suffix: string): string {
  const room = MAX_LENGTH - DATE_PREFIX_LENGTH - suffix.length;
  return (slugify(title, room) || 'untitled') + suffix;
}

function slugify(text: string, maxLength: number): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[łßøæœđðþı]/g, (letter) => TRANSLITERATIONS[letter] ?? letter)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/, '');
}

export async function createAtFreeSlugId<Id extends z.ZodType<string>>(
  schema: Id,
  title: string,
  date: string,
  create: (id: z.output<Id>) => Promise<boolean>,
): Promise<z.output<Id>> {
  const candidates = slugIdCandidates(title, date);
  for (;;) {
    const id = schema.parse(candidates.next().value);
    if (await create(id)) return id;
  }
}
