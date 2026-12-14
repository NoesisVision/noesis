import { describe, expect, it } from 'bun:test';
import { join } from 'node:path';
import { sentenceOf } from '#backend/app/scanners/system-model-builder/shared/sentence';

/** The cases of the BDD toolkit's `Sentence.cs`, which this port must agree with. */
const CASES = (await Bun.file(
  join(
    import.meta.dir,
    '../../../../toolkits/dotnet/bdd/src/Shared/Sentence.cases.json',
  ),
).json()) as [string, string][];

describe('an identifier as a sentence', () => {
  it.each(CASES)(
    'turns %p into %p, as the toolkit does',
    (identifier, sentence) => {
      expect<unknown>(sentenceOf(identifier)).toBe(sentence);
    },
  );
});
