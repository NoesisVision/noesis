import {
  IconChevronRight,
  IconListCheck,
  IconScale,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Accordion } from '#/shared/design-system/accordion.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Button } from '#/shared/design-system/button.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Title } from '#/shared/design-system/title.tsx';
import type { DesignedScenarioInput } from '#backend/app/design-docs/design-doc.ts';
import type { PartOwner } from '../../../design-doc-edit.ts';
import { valueOf } from '../../../design-doc-field.ts';
import { ruleNameOf } from '../../../rules.ts';
import { NewScenarioButton } from '../../unit-editor/new-buttons.tsx';
import { ScenarioActions } from '../../unit-editor/scenario-actions.tsx';
import { ChangeBadge } from '../change-badge.tsx';
import { useChangeMarks } from '../change-marks-context.ts';
import { nameFieldsOf, WrittenBy } from '../human-mark.tsx';
import { MarkdownReading } from '../markdown-reading.tsx';
import { SCENARIO_TRANSITION, useScenarioFocus } from './scenario-focus.tsx';
import type { ScenarioEntry } from './scenarios-of.ts';
import { ScenarioSteps } from './sections/scenario-steps-section.tsx';
import classes from './scenario-column.module.css';

export const SCENARIO_COLUMN_ID = 'element-scenarios';

export function ScenarioColumn({
  scenarios,
  id,
  defaultOpen = false,
  headingOrder,
  owner,
}: {
  scenarios: ScenarioEntry[];
  id?: string;
  defaultOpen?: boolean;
  headingOrder?: 3 | 4 | 5 | 6;
  owner?: PartOwner;
}) {
  const values = scenarios.map((_, index) => String(index));
  const focus = useScenarioFocus();
  const marked = useChangeMarks();
  const [own, setOwn] = useState<string[]>(defaultOpen ? values : []);
  const { open, setOpen } = focus ?? { open: own, setOpen: setOwn };
  const allOpen = open.length === scenarios.length;
  const heading = (
    <>
      <IconListCheck size={16} aria-hidden />
      Scenarios
    </>
  );
  return (
    <Box
      component="section"
      id={id}
      className={classes.column}
      data-panel={focus !== null || undefined}
    >
      <Group gap="xs" px="sm" className={classes.header}>
        {headingOrder === undefined ? (
          <Text span className={classes.title}>
            {heading}
          </Text>
        ) : (
          <Title order={headingOrder} className={classes.title}>
            {heading}
          </Title>
        )}
        {scenarios.length > 0 && (
          <Button
            variant="subtle"
            size="xs"
            ml="auto"
            onClick={() => {
              focus?.release();
              setOpen(allOpen ? [] : values);
            }}
          >
            {allOpen ? 'Collapse all' : 'Expand all'}
          </Button>
        )}
      </Group>
      <Accordion
        multiple
        value={open}
        onChange={setOpen}
        transitionDuration={SCENARIO_TRANSITION}
        chevronPosition="left"
        chevron={<IconChevronRight size={16} />}
        classNames={{
          root: classes.accordion,
          item: classes.item,
          control: classes.control,
          chevron: classes.chevron,
          label: classes.label,
          content: classes.panel,
        }}
      >
        {scenarios.map((entry, index) => (
          <Accordion.Item
            key={`${entry.change}:${entry.id}`}
            value={values[index]!}
            data-scenario={values[index]}
            data-dimmed={
              (focus?.rule != null && entry.rule !== focus.rule) || undefined
            }
            data-change={
              marked && entry.change !== 'unchanged' ? entry.change : undefined
            }
          >
            <div className={classes.head}>
              <Accordion.Control>
                <span className={classes.text}>
                  <span className={classes.nameLine}>
                    <WrittenBy fields={nameFieldsOf(entry.scenario)}>
                      <span
                        className={classes.name}
                        title={entry.name}
                        data-removed={entry.change === 'removed' || undefined}
                      >
                        {entry.name}
                      </span>
                    </WrittenBy>
                    <span className={classes.change}>
                      <ChangeBadge change={entry.change} inline />
                    </span>
                  </span>
                  {entry.ruleName !== undefined && (
                    <span className={classes.rule}>
                      <IconScale size={12} aria-hidden />
                      <span className={classes.ellipsis}>{entry.ruleName}</span>
                    </span>
                  )}
                </span>
              </Accordion.Control>
              {owner !== undefined && (
                <ScenarioActions
                  scenario={{
                    kind: 'scenario',
                    id: entry.id,
                    owner:
                      entry.rule === undefined
                        ? owner
                        : { ...owner, rule: entry.rule },
                  }}
                />
              )}
            </div>
            <Accordion.Panel>
              {entry.scenario === null ? (
                <Text c="dimmed" size="sm">
                  This design removes it.
                </Text>
              ) : (
                <ScenarioBody scenario={entry.scenario} />
              )}
            </Accordion.Panel>
          </Accordion.Item>
        ))}
      </Accordion>
      {owner !== undefined && <NewScenarioButton owner={owner} />}
    </Box>
  );
}

const plain = (text: string) =>
  text
    .trim()
    .replace(/[.!?…:;]+$/, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();

function ScenarioBody({ scenario }: { scenario: DesignedScenarioInput }) {
  const description = valueOf(scenario.description)?.trim();
  const says =
    description && plain(description) !== plain(ruleNameOf(scenario));
  return (
    <>
      {says && (
        <Text component="div" size="sm" c="dimmed" mb="xs">
          <MarkdownReading markdown={description} />
        </Text>
      )}
      <ScenarioSteps scenario={scenario} />
    </>
  );
}
