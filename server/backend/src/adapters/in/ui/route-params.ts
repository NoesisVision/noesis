import { sValidator } from '@hono/standard-validator';
import { z } from 'zod';
import { ChangeId } from '#backend/app/changes/change-id';
import { DesignDocId } from '#backend/app/design-docs/design-doc-id';
import { DocumentId } from '#backend/app/information-sources/document-id';
import { type Entity, NotFoundError } from '#backend/app/not-found-error';

const ENTITY_OF = new Map<z.core.$ZodType, Entity>([
  [ChangeId, 'change'],
  [DesignDocId, 'design document'],
  [DocumentId, 'document'],
]);

export function routeParams<T extends z.ZodRawShape>(shape: T) {
  return sValidator('param', z.object(shape), (result, c) => {
    if (result.success) return;
    const keys = result.error.flatMap(({ path }) => firstKey(path) ?? []);
    const key = keys.find((k) => shape[k] === ChangeId) ?? keys[0] ?? '';
    const schema = shape[key];
    const entity = schema === undefined ? undefined : ENTITY_OF.get(schema);
    throw new NotFoundError(entity ?? 'change', c.req.param(key) ?? '');
  });
}

function firstKey(
  path: ReadonlyArray<PropertyKey | { key: PropertyKey }> | undefined,
): string | undefined {
  const [first] = path ?? [];
  const key = typeof first === 'object' ? first.key : first;
  return typeof key === 'string' ? key : undefined;
}
