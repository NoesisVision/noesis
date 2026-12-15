import {
  addressOf,
  childIdOf,
  isBuildingBlock,
  isWithin,
  nameOf,
  parentOf,
  prefixOf,
} from '#/shared/model/element-id.ts';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import { keysOf, topSetOf, unitStateOf } from './design-doc-change-sets.ts';
import {
  ELEMENT_KINDS,
  type ElementKind,
  type UnitRef,
} from './design-doc-unit.ts';

export const canMove = (doc: DesignDocumentInput, ref: UnitRef): boolean =>
  (ref.kind === 'module' ||
    ref.kind === 'building_block' ||
    ref.kind === 'behavior') &&
  unitStateOf(doc, ref) === 'added';

export const movedIdOf = (ref: UnitRef, to: string | null): string =>
  childIdOf(ref.kind as ElementKind, to, nameOf(ref.id));

export function moveDestinationsOf(
  doc: DesignDocumentInput,
  ref: UnitRef,
): (string | null)[] {
  if (!canMove(doc, ref)) return [];
  const parentKind = ref.kind === 'behavior' ? 'building_block' : 'module';
  const candidates: (string | null)[] = [
    ...(ref.kind === 'module' ? [null] : []),
    ...parentsNamedIn(doc, parentKind),
  ];
  const here = parentOf(ref.id);
  return candidates.filter(
    (to) =>
      to !== here &&
      (to === null || !isWithin(to, ref.id)) &&
      (to === null ||
        unitStateOf(doc, { kind: parentKind, id: to }) !== 'removed') &&
      unitStateOf(doc, {
        kind: ref.kind as ElementKind,
        id: movedIdOf(ref, to),
      }) === 'unchanged',
  );
}

function parentsNamedIn(
  doc: DesignDocumentInput,
  kind: 'module' | 'building_block',
): string[] {
  const found = new Set<string>();
  const prefix = prefixOf(kind);
  const take = (id: string) => {
    for (let at: string | null = id; at !== null; at = parentOf(at))
      if (at.startsWith(prefix)) found.add(at);
  };
  for (const elementKind of ELEMENT_KINDS)
    keysOf(topSetOf(doc, elementKind)).forEach(take);
  if (kind === 'building_block') blocksNamedIn(doc).forEach(take);
  return [...found].sort((a, b) => addressOf(a).localeCompare(addressOf(b)));
}

export function blocksNamedIn(doc: DesignDocumentInput): string[] {
  const found = new Set<string>();
  const walk = (node: unknown): void => {
    if (typeof node === 'string') {
      if (isBuildingBlock(node)) found.add(node);
    } else if (Array.isArray(node)) node.forEach(walk);
    else if (typeof node === 'object' && node !== null)
      Object.values(node).forEach(walk);
  };
  walk(doc);
  return [...found].sort((a, b) => addressOf(a).localeCompare(addressOf(b)));
}
