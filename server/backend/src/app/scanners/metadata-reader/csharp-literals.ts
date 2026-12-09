import type { LiteralReader } from './vocabulary';

const ESCAPES: Record<string, string> = {
  n: '\n',
  r: '\r',
  t: '\t',
  '0': '\0',
  a: '\u0007',
  b: '\b',
  f: '\f',
  v: '\v',
  e: '\u001b',
  '\\': '\\',
  '"': '"',
  "'": "'",
};

export const csharpLiterals: LiteralReader = (literal) => {
  const text = literal.trim();
  if (text === 'null') return null;
  if (text.startsWith('"""')) {
    const end = text.lastIndexOf('"""');
    return end > 2 ? text.slice(3, end).trim() : text;
  }
  if (text.startsWith('@"') && text.endsWith('"')) {
    return text.slice(2, -1).replaceAll('""', '"');
  }
  if (text.startsWith('"') && text.endsWith('"') && text.length >= 2) {
    return unescape(text.slice(1, -1));
  }
  return text;
};

function unescape(body: string): string {
  return body.replace(
    /\\(U[0-9a-fA-F]{8}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{1,4}|.)/g,
    (whole, code: string) => {
      if (code.startsWith('U')) {
        return String.fromCodePoint(Number.parseInt(code.slice(1), 16));
      }
      if (code.startsWith('u') || code.startsWith('x')) {
        return String.fromCharCode(Number.parseInt(code.slice(1), 16));
      }
      return ESCAPES[code] ?? whole;
    },
  );
}
