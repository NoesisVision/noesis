import { IconAlertCircle } from '@tabler/icons-react';
import { Fragment, type ReactNode } from 'react';
import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { Box } from '#/shared/design-system/box.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Title } from '#/shared/design-system/title.tsx';
import type { DesignedRuleInput } from '#backend/app/design-docs/design-doc.ts';
import type { ElementKind } from '../../design-doc-edit.ts';
import { valueOf } from '../../design-doc-field.ts';
import {
  changesDetails,
  classificationOf,
  type PlacedRule,
} from '../../design-doc-requirements.ts';
import { ruleParts } from '../../rule-sections.ts';
import { ScenarioColumn } from '../element-details/body/scenario-column.tsx';
import { scenarioEntriesOf } from '../element-details/body/scenarios-of.ts';
import { ChangeBadge } from '../element-details/change-badge.tsx';
import { MarkdownReading } from '../element-details/markdown-reading.tsx';
import { useNewScenarioOwner } from '../unit-editor/new-buttons.tsx';
import { useUnitEditing } from '../unit-editor/unit-editing.ts';
import { entryMark } from './entry-mark.ts';
import {
  ElementLink,
  type ElementLinkProps,
  RuleField,
  RuleFields,
} from './rule-details.tsx';
import classes from './requirements-view.module.css';

export function RuleEntry({
  path,
  selected,
  placed,
  changeId,
  docId,
}: ElementLinkProps & {
  path: string;
  selected: boolean;
}) {
  const element = (
    <ElementLink placed={placed} changeId={changeId} docId={docId} />
  );
  const mark = entryMark(path, selected);
  if (placed.change === 'removed')
    return (
      <Box component="article" className={classes.rule} {...mark}>
        <RuleHead name={placed.name} change="removed" />
        <RuleFields>
          <RuleField name="Module">{placed.module.name}</RuleField>
          <RuleField name="Element">{element}</RuleField>
        </RuleFields>
      </Box>
    );

  const { rule, change } = placed;
  return (
    <Box component="article" className={classes.rule} {...mark}>
      <RuleHead
        name={placed.name}
        change={change}
        location={
          <Location
            placed={placed}
            element={
              <ElementLink
                placed={placed}
                changeId={changeId}
                docId={docId}
                bare
              />
            }
          />
        }
      />
      <RuleBody rule={rule} />
      <Verification placed={placed} change={change} />
    </Box>
  );
}

export function RuleHead({
  name,
  change,
  location,
}: {
  name: string;
  change: OutlineChange;
  location?: ReactNode;
}) {
  return (
    <Box component="header" className={classes.ruleHead}>
      <Group gap={10} className={classes.entryTitle}>
        <Title
          order={3}
          className={classes.ruleName}
          data-removed={change === 'removed' || undefined}
        >
          {name}
        </Title>
        <ChangeBadge change={change} size="sm" />
      </Group>
      {location}
    </Box>
  );
}

export function Location({
  placed,
  element,
}: {
  placed: Extract<PlacedRule, { change: 'added' | 'modified' }>;
  element: ReactNode;
}) {
  const kind = classificationOf(placed.rule);
  return (
    <Text className={classes.location}>
      {kind !== null && `${kind} · `}
      {placed.module.name} › {element}
      {changesDetails(placed) && (
        <ChangeBadge change="modified" inline>
          changed
        </ChangeBadge>
      )}
    </Text>
  );
}

export function RuleBody({ rule }: { rule: DesignedRuleInput }) {
  const description = valueOf(rule.description)?.trim() ?? '';
  const rationale = valueOf(rule.rationale);
  const parts = ruleParts(description);
  const kind = classificationOf(rule);
  if (description === '' && rationale === null && kind === null) return null;
  return (
    <Box component="dl" className={classes.parts}>
      {parts !== null ? (
        parts.map((part) => (
          <Fragment key={part.name}>
            <dt>{part.name}</dt>
            <dd>
              {part.steps === null ? (
                <MarkdownReading markdown={part.text} />
              ) : (
                <ol className={classes.steps}>
                  {part.steps.map((step) => (
                    <li key={step}>
                      <MarkdownReading markdown={step} />
                    </li>
                  ))}
                </ol>
              )}
            </dd>
          </Fragment>
        ))
      ) : description !== '' ? (
        <>
          <dt>Rule</dt>
          <dd>
            <MarkdownReading markdown={description} />
          </dd>
        </>
      ) : null}
      {kind !== null && (
        <>
          <dt>Kind</dt>
          <dd>{kind}</dd>
        </>
      )}
      {rationale !== null && (
        <>
          <dt>Rationale</dt>
          <dd>{rationale}</dd>
        </>
      )}
    </Box>
  );
}

function Verification({
  placed,
  change,
}: {
  placed: PlacedRule;
  change: 'added' | 'modified';
}) {
  const scenarios = scenarioEntriesOf(placed.scenarios, { id: placed.id });
  if (scenarios.length === 0)
    return change === 'added' ? (
      <Box className={classes.unverified}>
        <Box component="span" className={classes.unverifiedText}>
          <IconAlertCircle size={16} aria-hidden />
          No scenario verifies this rule
        </Box>
        <AddScenario placed={placed} />
      </Box>
    ) : (
      <Box className={classes.footNote}>Scenarios unchanged</Box>
    );
  return (
    <Box className={classes.verification}>
      <ScenarioColumn scenarios={scenarios} defaultOpen headingOrder={4} />
    </Box>
  );
}

function AddScenario({ placed }: { placed: PlacedRule }) {
  const editing = useUnitEditing();
  const { kind, id } = placed.element;
  const preset = useNewScenarioOwner(
    isElementKind(kind) ? { kind, id, rule: placed.id } : undefined,
  );
  if (editing === null || preset === null) return null;
  return (
    <Button
      variant="default"
      size="xs"
      aria-label={`Add a scenario for the rule ${placed.name}`}
      onClick={() =>
        editing.write({ mode: 'add', kind: 'scenario', owner: preset })
      }
    >
      Add scenario
    </Button>
  );
}

const isElementKind = (kind: string): kind is ElementKind =>
  kind === 'module' || kind === 'building_block' || kind === 'behavior';
