import {
  type DateLike,
  type DateStyle,
  isoDate,
  useDateFormat,
} from './date-format.ts';

interface FormattedDateProps {
  value: DateLike;
  dateStyle?: DateStyle;
}

export function FormattedDate({ value, dateStyle }: FormattedDateProps) {
  const { format } = useDateFormat();
  const iso = isoDate(value);

  return <time dateTime={iso || undefined}>{format(value, dateStyle)}</time>;
}
