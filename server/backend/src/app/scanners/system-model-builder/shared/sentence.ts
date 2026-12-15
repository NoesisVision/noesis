export function sentenceOf(identifier: string): string {
  const words: string[] = [];
  let word = '';
  for (let at = 0; at < identifier.length; at++) {
    const character = identifier.charAt(at);
    if (character === '_') {
      if (word !== '') words.push(word);
      word = '';
      continue;
    }
    if (word !== '' && startsWord(identifier, at)) {
      words.push(word);
      word = '';
    }
    word += character;
  }
  if (word !== '') words.push(word);
  return words
    .map((each, index) =>
      index === 0 || isCapitalRun(each) ? each : each.toLowerCase(),
    )
    .join(' ');
}

const UPPER = /^\p{Lu}$/u;
const LOWER = /^\p{Ll}$/u;
const LETTER = /^\p{L}$/u;
const DIGIT = /^\p{Nd}$/u;

function startsWord(identifier: string, at: number): boolean {
  const current = identifier.charAt(at);
  const previous = identifier.charAt(at - 1);
  if (DIGIT.test(current)) return LETTER.test(previous);
  if (!UPPER.test(current)) return false;
  if (LOWER.test(previous) || DIGIT.test(previous)) return true;
  return UPPER.test(previous) && LOWER.test(identifier.charAt(at + 1));
}

function isCapitalRun(word: string): boolean {
  return word.length > 1 && !LOWER_ANYWHERE.test(word);
}

const LOWER_ANYWHERE = /\p{Ll}/u;
