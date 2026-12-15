import { markWordOf } from '#/features/design-docs/element-reader.ts';
import type { Badge, SlotRelation } from '../../system-model-exploration.ts';

export const badgeSaidOf = (badge: Badge) => {
  const word = markWordOf(badge.cardinality);
  return `${badge.name}: ${badge.typeName}${word === null ? '' : `, ${word}`}`;
};

interface SignatureSlot {
  badge: Badge;
  named: boolean;
}

export const NO_OUTPUT = Symbol('no output');

export type SignaturePart = string | SignatureSlot | typeof NO_OUTPUT;

const SIGNATURE_CHAR = 7.3;
const SIGNATURE_ROOM = 370;

const signatureSlotWidthOf = ({ badge, named }: SignatureSlot) =>
  ((named ? badge.name.length + 2 : 0) + badge.typeName.length) *
    SIGNATURE_CHAR +
  (badge.cardinality === '1' ? 0 : 22) +
  (badge.onDiagram ? 13 : 0) +
  4;

const NO_OUTPUT_WIDTH = 'void'.length * SIGNATURE_CHAR + 4;

const signaturePartWidthOf = (part: SignaturePart) => {
  if (part === NO_OUTPUT) return NO_OUTPUT_WIDTH;
  return typeof part === 'string'
    ? part.length * SIGNATURE_CHAR
    : signatureSlotWidthOf(part);
};

export const signatureLineWidthOf = (line: readonly SignaturePart[]) =>
  Math.ceil(line.reduce((all, part) => all + signaturePartWidthOf(part), 0));

export function signatureLinesOf(
  badges: readonly Badge[],
  noOutput = false,
): SignaturePart[][] {
  const of = (relation: SlotRelation) =>
    badges.filter((badge) => badge.relation === relation);
  const inputs = of('input').map((badge) => ({ badge, named: true }));
  const outputs: SignaturePart[] = of('output').flatMap((badge, at) => [
    ...(at === 0 ? [] : [', ']),
    { badge, named: false },
  ]);
  const given: SignaturePart[] = noOutput ? [NO_OUTPUT] : outputs;
  const gives: SignaturePart[] =
    given.length === 0 ? [')'] : [') → ', ...given];
  const lines: SignaturePart[][] = [];
  if (inputs.length + given.length > 0) {
    const one: SignaturePart[] = [
      '(',
      ...inputs.flatMap((slot, at) => (at === 0 ? [slot] : [', ', slot])),
      ...gives,
    ];
    if (signatureLineWidthOf(one) <= SIGNATURE_ROOM) lines.push(one);
    else
      lines.push(
        ['('],
        ...inputs.map((slot, at) =>
          at < inputs.length - 1 ? ['  ', slot, ','] : ['  ', slot],
        ),
        gives,
      );
  }
  for (const badge of of('state')) lines.push([{ badge, named: true }]);
  return lines;
}
