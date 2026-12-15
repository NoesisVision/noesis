import { type ReactNode, useMemo } from 'react';
import { createDateFormat, DateFormatContext } from './date-format.ts';

interface DateFormatProviderProps {
  language?: string | readonly string[];
  children: ReactNode;
}

export function DateFormatProvider({
  language,
  children,
}: DateFormatProviderProps) {
  const tags = typeof language === 'string' ? language : language?.join(',');
  const format = useMemo(
    () => createDateFormat(tags === undefined ? undefined : tags.split(',')),
    [tags],
  );

  return <DateFormatContext value={format}>{children}</DateFormatContext>;
}
