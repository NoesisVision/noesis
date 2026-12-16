import { createContext, useContext } from 'react';

export type DateLike = Date | string | number;

export type DateStyle = 'short' | 'medium' | 'long' | 'full';

const DEFAULT_STYLE: DateStyle = 'medium';

export interface DateFormat {
  locale: string;
  format: (value: DateLike, dateStyle?: DateStyle) => string;
}

export const DateFormatContext = createContext<DateFormat | null>(null);

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function readerLanguages(): string[] {
  return [...(globalThis.navigator?.languages ?? [])];
}

function namesADay(value: DateLike): boolean {
  return typeof value === 'string' && DAY.test(value);
}

function toDate(value: DateLike): Date {
  return value instanceof Date ? value : new Date(value);
}

export function isoDate(value: DateLike): string {
  const date = toDate(value);
  if (Number.isNaN(date.getTime())) return '';
  return typeof value === 'string' ? value : date.toISOString();
}

export function createDateFormat(
  language?: string | readonly string[],
): DateFormat {
  const languages = language ?? readerLanguages();
  const formatters = new Map<string, Intl.DateTimeFormat>();
  const formatter = (dateStyle: DateStyle, day: boolean) => {
    const key = `${dateStyle}:${day}`;
    const known = formatters.get(key);
    if (known) return known;

    const built = new Intl.DateTimeFormat(
      languages,
      day ? { dateStyle, timeZone: 'UTC' } : { dateStyle, timeStyle: 'short' },
    );
    formatters.set(key, built);
    return built;
  };

  return {
    locale: formatter(DEFAULT_STYLE, true).resolvedOptions().locale,
    format: (value: DateLike, dateStyle: DateStyle = DEFAULT_STYLE): string => {
      const date = toDate(value);
      if (Number.isNaN(date.getTime())) {
        return typeof value === 'string' ? value : '';
      }
      return formatter(dateStyle, namesADay(value)).format(date);
    },
  };
}

let readerFormat: DateFormat | null = null;

export function useDateFormat(): DateFormat {
  const provided = useContext(DateFormatContext);
  if (provided) return provided;
  readerFormat ??= createDateFormat();
  return readerFormat;
}
