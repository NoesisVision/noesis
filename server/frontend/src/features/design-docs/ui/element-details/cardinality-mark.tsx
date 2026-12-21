import { IconQuestionMark } from '@tabler/icons-react';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import { VisuallyHidden } from '#/shared/design-system/visually-hidden.tsx';
import { type MarkedCardinality, markWordOf } from '../../cardinality.ts';
import classes from './cardinality-mark.module.css';

export {
  isMarked,
  type MarkedCardinality,
  markWordOf,
} from '../../cardinality.ts';

const MARKS = {
  '*': {
    glyph: '[]',
    label: 'Many',
    tip: 'Many · holds any number of these',
  },
  '0..1': {
    Icon: IconQuestionMark,
    label: 'Optional',
    tip: 'Optional · holds one of these or none',
  },
} as const satisfies Record<MarkedCardinality, unknown>;

export function CardinalityMark({
  cardinality,
  tip = false,
  tooltipProps,
}: {
  cardinality: MarkedCardinality;
  tip?: boolean;
  tooltipProps?: { className?: string } & Record<`data-${string}`, string>;
}) {
  const says = MARKS[cardinality].tip;
  const mark = markIconOf(cardinality);
  return (
    <>
      <VisuallyHidden>{`, ${markWordOf(cardinality)}`}</VisuallyHidden>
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
