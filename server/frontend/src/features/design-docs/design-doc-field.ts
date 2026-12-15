import type { DesignDocFieldAuthor } from '#backend/app/design-docs/design-doc-field.ts';

export type DesignDocFieldInput<T> =
  | { changed: false }
  | {
      changed?: true | undefined;
      value: T;
      author?: DesignDocFieldAuthor | undefined;
    }
  | undefined;

export function valueOf<T>(
  field: DesignDocFieldInput<T> | undefined,
): T | null {
  return field !== undefined && 'value' in field ? field.value : null;
}

export function isUnchanged(field: DesignDocFieldInput<unknown>): boolean {
  return field === undefined || !('value' in field);
}

export function isHumanAuthored(field: DesignDocFieldInput<unknown>): boolean {
  return field !== undefined && 'value' in field && field.author === 'human';
}

export interface FieldDraft<T> {
  written: boolean;
  value: T;
}

export function draftOf<T>(
  field: DesignDocFieldInput<T>,
  blank: T,
  written = !isUnchanged(field),
): FieldDraft<T> {
  return { written, value: valueOf(field) ?? blank };
}

export function fieldFrom<T>(
  draft: FieldDraft<T>,
  original: DesignDocFieldInput<T>,
): DesignDocFieldInput<T> {
  if (!draft.written) return { changed: false };
  if (
    original !== undefined &&
    'value' in original &&
    JSON.stringify(original.value) === JSON.stringify(draft.value)
  ) {
    return original;
  }
  return { changed: true, value: draft.value, author: 'human' };
}

export function authorOf(
  field: DesignDocFieldInput<unknown>,
): DesignDocFieldAuthor | null {
  if (isUnchanged(field)) return null;
  return isHumanAuthored(field) ? 'human' : 'agent';
}
