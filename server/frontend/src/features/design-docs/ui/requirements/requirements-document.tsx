import { IconAlertCircle } from '@tabler/icons-react';
import type { ReactNode, Ref } from 'react';
import { plural } from '#/features/design-docs/ui/plural.ts';
import { Box } from '#/shared/design-system/box.tsx';
import { List } from '#/shared/design-system/list.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Title } from '#/shared/design-system/title.tsx';
import { valueOf } from '../../design-doc-field.ts';
import {
  decisionPath,
  OTHER_DECISIONS_PATH,
  OTHER_DECISIONS_TITLE,
  type PlacedRule,
  problemPath,
  REQUIREMENTS_SUMMARY,
  type RequirementsOutline,
  type RequirementsSummary,
  rulePath,
  RULES_PATH,
  RULES_TITLE,
  type StatedDecision,
  type StatedProblem,
  UNSOLVED_PROBLEMS_PATH,
  UNSOLVED_PROBLEMS_TITLE,
} from '../../design-doc-requirements.ts';
import type { DesignDocDetail } from '../../design-docs.api.ts';
import { scenarioEntriesOf } from '../element-details/body/scenarios-of.ts';
import { ChangeBadge } from '../element-details/change-badge.tsx';
import { MarkdownReading } from '../element-details/markdown-reading.tsx';
import { DecisionEntry } from './decision-entry.tsx';
import { type EntryMark, entryMark } from './entry-mark.ts';
import { RuleEntry } from './rule-entry.tsx';
import { Remark } from './statement.tsx';
import classes from './requirements-view.module.css';

export function RequirementsDocument({
  ref,
  changeId,
  document: doc,
  requirements,
  selected,
}: {
  ref: Ref<HTMLDivElement>;
  changeId: string;
  document: DesignDocDetail['document'];
  requirements: RequirementsOutline;
  selected: string | null;
}) {
  const decisionEntry = (decision: StatedDecision, under: string) => {
    const path = decisionPath(decision.id, under);
    return (
      <DecisionEntry
        key={path}
        path={path}
        selected={selected === path}
        decision={decision}
      />
    );
  };
  const mark = (path: string) => entryMark(path, selected === path);

  return (
    <Stack ref={ref} gap={0} px="lg" pt="lg" className={classes.page}>
      <Summary summary={requirements.summary} />

      {requirements.problems.map((problem) => (
        <Section key={problem.id} {...mark(problemPath(problem.id))}>
          <SectionHead>
            <ProblemEyebrow problem={problem} />
            <Title order={2} className={classes.problemName}>
              {problem.name}
            </Title>
            <ProblemDefinition problem={problem} />
          </SectionHead>
          {problem.change !== 'removed' && (
            <>
              <Box className={classes.decisionsLabel}>Decisions</Box>
              <Box className={classes.rules}>
                {problem.decisions.length > 0 ? (
                  problem.decisions.map((decision) =>
                    decisionEntry(decision, problemPath(problem.id)),
                  )
                ) : (
                  <Text className={classes.emptyCard}>
                    {problem.change === 'added'
                      ? 'No decision of this design solves this problem.'
                      : 'This design adds no decision that solves this problem.'}
                  </Text>
                )}
              </Box>
            </>
          )}
        </Section>
      ))}

      {requirements.otherDecisions.length > 0 && (
        <Section {...mark(OTHER_DECISIONS_PATH)}>
          <SectionHead>
            <Title order={2} size="h3">
              {OTHER_DECISIONS_TITLE}
            </Title>
            <Remark>Decisions that solve no problem this design states.</Remark>
          </SectionHead>
          <Box className={classes.rules}>
            {requirements.otherDecisions.map((decision) =>
              decisionEntry(decision, OTHER_DECISIONS_PATH),
            )}
          </Box>
        </Section>
      )}

      <Section {...mark(RULES_PATH)}>
        <SectionHead>
          <Title order={2} size="h3">
            {RULES_TITLE}
          </Title>
          <Coverage rules={requirements.rules} />
        </SectionHead>
        <Box className={classes.rules}>
          {requirements.rules.length > 0 ? (
            requirements.rules.map((placed) => {
              const path = rulePath(placed.id);
              return (
                <RuleEntry
                  key={path}
                  path={path}
                  selected={selected === path}
                  placed={placed}
                  changeId={changeId}
                  docId={doc.id}
                />
              );
            })
          ) : (
            <Text className={classes.emptyCard}>
              This design changes no rules.
            </Text>
          )}
        </Box>
      </Section>

      <Section {...mark(UNSOLVED_PROBLEMS_PATH)}>
        <SectionHead gap={requirements.unsolvedProblems.length > 0}>
          <Title order={2} size="h3">
            {UNSOLVED_PROBLEMS_TITLE}
          </Title>
          <Remark>Problems this design adds that no decision solves.</Remark>
        </SectionHead>
        <Box className={classes.rules}>
          {requirements.unsolvedProblems.length > 0 ? (
            requirements.unsolvedProblems.map((problem) => (
              <Box
                key={problem.id}
                component="article"
                className={classes.rule}
                {...mark(problemPath(problem.id, UNSOLVED_PROBLEMS_PATH))}
              >
                <Box component="header" className={classes.ruleHead}>
                  <ProblemEyebrow problem={problem} />
                  <Title
                    order={3}
                    className={`${classes.ruleName} ${classes.entryTitle}`}
                  >
                    {problem.name}
                  </Title>
                </Box>
                <Box className={classes.cardBody}>
                  <ProblemDefinition problem={problem} small />
                </Box>
              </Box>
            ))
          ) : (
            <Text className={classes.emptyCard}>
              Every problem this design adds has a decision that solves it.
            </Text>
          )}
        </Box>
      </Section>
    </Stack>
  );
}

function Section({ children, ...mark }: { children: ReactNode } & EntryMark) {
  return (
    <Box component="section" mt="xl" className={classes.section} {...mark}>
      {children}
    </Box>
  );
}

function SectionHead({
  children,
  gap = false,
}: {
  children: ReactNode;
  gap?: boolean;
}) {
  return (
    <Box className={classes.sectionHead} data-gap={gap || undefined}>
      {children}
    </Box>
  );
}

function Summary({ summary }: { summary: RequirementsSummary }) {
  return (
    <List
      mt="sm"
      ps={0}
      fz="sm"
      c="var(--noesis-secondary-text)"
      listStyleType="none"
      classNames={{ root: classes.summary, itemLabel: classes.count }}
    >
      {REQUIREMENTS_SUMMARY.map(({ key, one, many, gap }) => {
        const count = summary[key];
        const marked = gap && count > 0;
        return (
          <List.Item key={key} data-gap={marked || undefined}>
            {marked && <IconAlertCircle size={14} aria-hidden />}
            <Text span inherit fw={700} className={classes.number}>
              {count}
            </Text>{' '}
            {plural(count, one, many)}
          </List.Item>
        );
      })}
    </List>
  );
}

function ProblemEyebrow({
  problem: { change, written },
}: {
  problem: StatedProblem;
}) {
  const stakeholder = valueOf(written?.stakeholder);
  return (
    <Text className={classes.problemEyebrow}>
      <Text span inherit className={classes.problemKind}>
        Problem
      </Text>
      {stakeholder !== null && stakeholder.trim() !== '' && (
        <>
          {' · Stakeholder '}
          <Text span inherit fw={600} c="var(--mantine-color-text)">
            {stakeholder}
          </Text>
        </>
      )}{' '}
      {change !== 'added' && <ChangeBadge change={change} inline />}
    </Text>
  );
}

function ProblemDefinition({
  problem: { written },
  small = false,
}: {
  problem: StatedProblem;
  small?: boolean;
}) {
  const definition = valueOf(written?.definition);
  if (definition === null) return null;
  return (
    <Box className={classes.problemDefinition} data-small={small || undefined}>
      <MarkdownReading markdown={definition} />
    </Box>
  );
}

function Coverage({ rules }: { rules: PlacedRule[] }) {
  const counted = rules.filter((placed) => placed.change !== 'removed');
  if (counted.length === 0) return null;
  const verified = counted.filter(
    (placed) =>
      placed.rule !== null && scenarioEntriesOf(placed.scenarios).length > 0,
  ).length;
  const complete = verified === counted.length;
  return (
    <Box className={classes.coverage} data-complete={complete || undefined}>
      <Text span fw={600}>
        {counted.length} {plural(counted.length, 'rule', 'rules')}
      </Text>
      <Text span c="var(--noesis-secondary-text)" aria-hidden>
        ·
      </Text>
      <Text span fw={600} className={classes.coverageVerified}>
        {verified} verified by a scenario
      </Text>
      <Box className={classes.coverageBar} aria-hidden>
        <Box
          className={classes.coverageFill}
          style={{ width: `${(verified / counted.length) * 100}%` }}
        />
      </Box>
    </Box>
  );
}
