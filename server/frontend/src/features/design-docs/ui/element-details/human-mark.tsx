import type { ReactNode } from 'react';
import {
  type DesignDocFieldInput,
  isHumanAuthored,
  valueOf,
} from '../../design-doc-field.ts';
import { HoverMarks } from '../unit-editor/hover-marks.tsx';
import classes from './human-mark.module.css';

type Fields = readonly (DesignDocFieldInput<unknown> | undefined)[];

export function writtenByHuman(fields: Fields): boolean {
  return fields.some(
    (field) =>
      field !== undefined && isHumanAuthored(field) && !blank(valueOf(field)),
  );
}

function blank(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

export function humanText(fields: Fields): string | undefined {
  return writtenByHuman(fields) ? classes.text : undefined;
}

export function WrittenBy({
  fields,
  children,
}: {
  fields: Fields;
  children: ReactNode;
}) {
  if (!writtenByHuman(fields)) return children;
  return (
    <span className={classes.written} data-written-by="human">
      {children}
      <HoverMarks human />
    </span>
  );
}

export function nameFieldsOf(unit: object | null | undefined): Fields {
  const written = fieldsOf(unit).filter(
    (field) => field !== undefined && 'value' in field,
  );
  const madeByHuman =
    written.length > 0 &&
    written.every((field) => field !== undefined && isHumanAuthored(field));
  return madeByHuman ? written : [];
}

function fieldsOf(unit: object | null | undefined): Fields {
  if (unit === null || unit === undefined) return [];
  return Object.values(unit).filter(
    (value): value is DesignDocFieldInput<unknown> =>
      typeof value === 'object' && value !== null && 'changed' in value,
  );
}
