import { Box } from '#/shared/design-system/box.tsx';
import { valueOf } from '../../design-doc-field.ts';
import type { StatedDecision } from '../../design-doc-requirements.ts';
import { MarkdownReading } from '../element-details/markdown-reading.tsx';
import { entryMark } from './entry-mark.ts';
import { RuleHead } from './rule-entry.tsx';
import classes from './requirements-view.module.css';

export function DecisionEntry({
  path,
  selected,
  decision: { name, change, written },
}: {
  path: string;
  selected: boolean;
  decision: StatedDecision;
}) {
  const circumstances = valueOf(written?.circumstances);
  const choice = valueOf(written?.choice);
  return (
    <Box
      component="article"
      className={classes.rule}
      {...entryMark(path, selected)}
    >
      <RuleHead name={name} change={change} />
      {(circumstances !== null || choice !== null) && (
        <Box component="dl" className={classes.parts}>
          {circumstances !== null && (
            <>
              <dt>Circumstances</dt>
              <dd>
                <MarkdownReading markdown={circumstances} />
              </dd>
            </>
          )}
          {choice !== null && (
            <>
              <dt>Choice</dt>
              <dd>{choice.option}</dd>
              <dt>Rationale</dt>
              <dd>
                <MarkdownReading markdown={choice.rationale} />
              </dd>
            </>
          )}
        </Box>
      )}
    </Box>
  );
}
