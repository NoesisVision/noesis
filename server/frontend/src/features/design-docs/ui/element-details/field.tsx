import type { ReactNode } from 'react';
import {
  type DesignDocFieldInput,
  isUnchanged,
  valueOf,
} from '../../design-doc-field.ts';
import { WrittenBy } from './human-mark.tsx';

export function Field<T = string>({
  field,
  format = String,
  fallback = 'unchanged',
  render = (text) => text,
}: {
  field: DesignDocFieldInput<T>;
  format?: (value: T) => string;
  fallback?: string;
  render?: (text: string) => ReactNode;
}) {
  const value = valueOf(field);
  return isUnchanged(field) || value === null ? (
    fallback
  ) : (
    <WrittenBy fields={[field]}>{render(format(value))}</WrittenBy>
  );
}
