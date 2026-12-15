export type TitleCase<S extends string> = string extends S
  ? string
  : S extends `${infer W} ${infer R}`
    ? `${TitleCase<W>} ${TitleCase<R>}`
    : S extends `${infer W}_${infer R}`
      ? `${TitleCase<W>}_${TitleCase<R>}`
      : Capitalize<Lowercase<S>>;

const WORD = /[^ _]+/gu;

const ACRONYMS: ReadonlyMap<string, string> = new Map([['dto', 'DTO']]);

export const modelWordOf = (word: string): string =>
  ACRONYMS.get(word) ?? titleCase(word.replaceAll('_', ' '));

export function titleCase<S extends string>(text: S): TitleCase<S> {
  return text.replace(
    WORD,
    (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
  ) as TitleCase<S>;
}
