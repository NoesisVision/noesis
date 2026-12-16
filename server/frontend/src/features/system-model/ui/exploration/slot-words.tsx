import {
  CardinalityMark,
  isMarked,
  markWordOf,
} from '#/features/design-docs/element-reader.ts';
import {
  type ExploredElement,
  groupLabelOf,
  type TypeRelations,
  type WalkStep,
} from '../../system-model-exploration.ts';
import { useThemedSurface } from './themes/diagram-theme-context.ts';
import classes from './slot-explorer.module.css';

export type Elements = ReadonlyMap<string, ExploredElement>;

export const kindOf = (type: string, elements: Elements) => {
  const element = elements.get(type);
  if (element === undefined) return 'Primitive';
  return groupLabelOf(element.pattern ?? element.kind);
};

const typeSaidOf = (step: WalkStep) => {
  const word = markWordOf(step.cardinality);
  return word === null ? step.typeName : `${step.typeName}, ${word}`;
};

export const slotNameOf = (step: WalkStep) =>
  step.behavior === undefined
    ? step.name
    : `${step.behavior.name} · ${step.name}`;

export const slotLabelOf = (step: WalkStep, round: boolean) =>
  `${step.relation} ${step.behavior === undefined ? '' : `${step.behavior.name} `}${step.name}: ${typeSaidOf(step)}${round ? ', already on the path' : ''}`;

export function TypeWords({ step }: { step: WalkStep }) {
  const surface = useThemedSurface('tooltip');
  return (
    <>
      <span className={classes.typeText}>{step.typeName}</span>
      {isMarked(step.cardinality) && (
        <CardinalityMark
          cardinality={step.cardinality}
          tip
          tooltipProps={surface}
        />
      )}
    </>
  );
}

export const opens = (step: WalkStep, elements: Elements) =>
  elements.has(step.type);

export const relatesToAnything = (relations: TypeRelations) =>
  relations.state.length + relations.input.length + relations.output.length > 0;
