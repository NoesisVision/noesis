import { IconQuestionMark } from '@tabler/icons-react';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import type { Cardinality } from '#backend/app/system-model/system-model.ts';
import classes from './cardinality-mark.module.css';

const MARKS = {
  '*': {
    glyph: '[]',
    word: 'many',
    label: 'Many',
    tip: 'Many · holds any number of these',
  },
  '0..1': {
    Icon: IconQuestionMark,
    word: 'optional',
    label: 'Optional',
    tip: 'Optional · holds one of these or none',
  },
} as const satisfies Partial<Record<Cardinality, unknown>>;

export type MarkedCardinality = keyof typeof MARKS;

export const markWordOf = (cardinality: string | null | undefined) =>
  isMarked(cardinality) ? MARKS[cardinality].word : null;

export const isMarked = (
  cardinality: string | null | undefined,
): cardinality is MarkedCardinality =>
  cardinality != null && Object.hasOwn(MARKS, cardinality);

export function CardinalityMark({
  cardinality,
  tip = false,
  tooltipProps,
}: {
  cardinality: MarkedCardinality;
  tip?: boolean;
  tooltipProps?: { className?: string } & Record<`data-${string}`, string>;
}) {
  const { word, tip: says } = MARKS[cardinality];
  const mark = markIconOf(cardinality);
  return (
    <>
      <VisuallyHidden>{`, ${word}`}</VisuallyHidden>
      {tip ? (
        <Tooltip label={says} openDelay={200} {...tooltipProps}>
          {mark}
        </Tooltip>
      ) : (
        mark
      )}
    </>
  );
}

function markIconOf(cardinality: MarkedCardinality) {
  const mark = MARKS[cardinality];
  return (
    <span className={classes.mark} data-cardinality={cardinality}>
      {'glyph' in mark ? (
        <span className={classes.glyph} aria-hidden>
          {mark.glyph}
        </span>
      ) : (
        <mark.Icon size={11} stroke={2.6} aria-hidden />
      )}
    </span>
  );
}

export function CardinalityNote({
  cardinality,
}: {
  cardinality: MarkedCardinality;
}) {
  const { label } = MARKS[cardinality];
  return (
    <span className={classes.note}>
      {markIconOf(cardinality)}
      <span className={classes.label}>{label}</span>
    </span>
  );
}
