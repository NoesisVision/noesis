import { KindIcon } from '#/features/design-docs/element-reader.ts';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { modelWordOf } from '#/shared/ui/title-case.ts';
import type { ScannedRule } from '#backend/app/system-model/system-model.ts';
import type { FlowResult, FlowStep } from '../../message-flow.ts';
import type { ExploredElement } from '../../system-model-exploration.ts';
import {
  BehaviorFace,
  Face,
  noteClass,
  pictureClass,
  type RuledReading,
} from './picture-face.tsx';
import classes from './message-flow.module.css';

const LANES = [
  'Who',
  'Asks',
  'Handled by',
  'Rules',
  'Results in',
  'Then',
] as const;

const BY_TYPE =
  'Joined by type: it takes what the behavior above returns, and the model records no call between them';

export function MessageFlowPicture({
  steps,
  reading,
}: {
  steps: readonly FlowStep[];
  reading: RuledReading;
}) {
  return (
    <div
      className={`${pictureClass} ${classes.flow}`}
      data-part="message-flow-picture"
      data-width="free"
    >
      <div className={classes.lanes}>
        {LANES.map((lane) => (
          <span key={lane} className={classes.lane} data-lane={lane}>
            {lane}
          </span>
        ))}
        <ol className={classes.steps}>
          {steps.map((step) => (
            <Step key={step.behavior.id} step={step} reading={reading} />
          ))}
        </ol>
      </div>
    </div>
  );
}

const nameOfRun = (
  behavior: ExploredElement,
  holder: ExploredElement | null,
) => (holder === null ? behavior.name : `${holder.name} · ${behavior.name}`);

function Step({ step, reading }: { step: FlowStep; reading: RuledReading }) {
  const taken = step.results.some(({ takers }) => takers.length > 0);
  const told = toldIn(step, reading);
  const filled = [
    step.actors.length > 0,
    step.asks.length > 0,
    true,
    told.length > 0,
    step.results.length > 0,
  ];
  const spineOf = (at: number) => {
    const above = filled.slice(0, at).some(Boolean);
    const below = filled.slice(at + 1).some(Boolean) || taken;
    if (filled[at] !== true) return above && below ? 'through' : undefined;
    if (above) return below ? 'through' : 'up';
    return below ? 'down' : undefined;
  };
  return (
    <li aria-label={`Step ${step.behavior.name}`} className={classes.step}>
      <div className={classes.cell} data-spine={spineOf(0)}>
        <Faces of={step.actors} reading={reading} />
      </div>
      <div className={classes.cell} data-spine={spineOf(1)}>
        <Faces of={step.asks} reading={reading} />
      </div>
      <div className={classes.cell} data-spine={spineOf(2)}>
        <BehaviorFace
          behavior={step.behavior}
          holder={step.holder}
          reading={reading}
        />
      </div>
      <div className={classes.cell} data-spine={spineOf(3)}>
        <Told told={told} reading={reading} />
      </div>
      <div className={classes.cell} data-spine={spineOf(4)}>
        <Faces
          of={step.results.map(({ message }) => message)}
          reading={reading}
        />
      </div>
      <div className={classes.then}>
        {step.results.map((result) => (
          <div key={result.message.id} className={classes.after}>
            {step.results.length > 1 && (
              <span className={noteClass}>after {result.message.name}</span>
            )}
            <Takers result={result} reading={reading} />
          </div>
        ))}
      </div>
    </li>
  );
}

interface ToldRules {
  id: string;
  by: string;
  rules: readonly ScannedRule[];
}

const toldIn = (step: FlowStep, reading: RuledReading): ToldRules[] =>
  step.chain.flatMap(({ behavior, holder }) => {
    const rules = reading.rules.get(behavior.id) ?? [];
    return rules.length === 0
      ? []
      : [{ id: behavior.id, by: nameOfRun(behavior, holder), rules }];
  });

function Told({
  told,
  reading,
}: {
  told: readonly ToldRules[];
  reading: RuledReading;
}) {
  if (told.length === 0) return null;
  return (
    <div className={classes.rules}>
      {told.map(({ id, by, rules }) => (
        <section key={id} aria-label={`Rules of ${by}`}>
          <p className={noteClass}>{by}</p>
          <ul>
            {rules.map((rule) => (
              <li key={rule.id}>
                <UnstyledButton
                  className={classes.rule}
                  data-state={
                    reading.selected === rule.id ? 'selected' : undefined
                  }
                  aria-pressed={reading.selected === rule.id}
                  onClick={() => reading.onRead(rule.id)}
                >
                  <KindIcon kind="rule" pattern={undefined} size={14} />
                  <span>{rule.name}</span>
                  <span className={noteClass}>{modelWordOf(rule.kind)}</span>
                </UnstyledButton>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Faces({
  of,
  reading,
}: {
  of: readonly ExploredElement[];
  reading: RuledReading;
}) {
  return of.map((element) => (
    <Face key={element.id} element={element} reading={reading} shaped />
  ));
}

function Takers({
  result,
  reading,
}: {
  result: FlowResult;
  reading: RuledReading;
}) {
  if (result.takers.length === 0)
    return <span className={classes.quiet}>Nothing takes it</span>;
  return (
    <ul className={classes.takers} aria-label={`Takes ${result.message.name}`}>
      {result.takers.map(({ step, recorded }) => (
        <li key={step.behavior.id} data-join={recorded ? 'recorded' : 'typed'}>
          {!recorded && (
            <span
              className={`${noteClass} ${classes.byType}`}
              data-tip={BY_TYPE}
            >
              by type
            </span>
          )}
          <BehaviorFace
            behavior={step.behavior}
            holder={step.holder}
            reading={reading}
          />
          <Told told={toldIn(step, reading)} reading={reading} />
          {step.results.map((next) => (
            <div key={next.message.id} className={classes.next}>
              <Face element={next.message} reading={reading} shaped />
              <Takers result={next} reading={reading} />
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}
