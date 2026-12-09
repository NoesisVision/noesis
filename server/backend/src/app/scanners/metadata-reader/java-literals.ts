import type { LiteralReader } from './vocabulary';

const ESCAPES: Record<string, string> = {
  n: '\n',
  r: '\r',
  t: '\t',
  b: '\b',
  f: '\f',
  s: ' ',
  '0': '\0',
  '\\': '\\',
  '"': '"',
  "'": "'",
};

export const javaLiterals: LiteralReader = (literal) => {
  const text = literal.trim();
  if (text === 'null') return null;
  if (text.startsWith('"""')) {
    const end = text.lastIndexOf('"""');
    return end > 2 ? unescape(text.slice(3, end).trim()) : text;
  }
  if (text.startsWith('"') && text.endsWith('"') && text.length >= 2) {
    return unescape(text.slice(1, -1));
  }
  return text;
};

function unescape(body: string): string {
  return body.replace(
    /\\(u[0-9a-fA-F]{4}|[0-3]?[0-7]{1,2}|.)/g,
    (whole, code: string) => {
      if (code.startsWith('u')) {
        return String.fromCharCode(Number.parseInt(code.slice(1), 16));
      }
      if (/^[0-7]+$/.test(code)) {
        return String.fromCharCode(Number.parseInt(code, 8));
      }
      return ESCAPES[code] ?? whole;
    },
  );
}
