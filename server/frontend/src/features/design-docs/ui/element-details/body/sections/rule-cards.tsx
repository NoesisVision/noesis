import { IconArrowRight, IconScale } from '@tabler/icons-react';
import { clsx } from 'clsx';
import { type ReactNode, useId, useState } from 'react';
import { counted } from '#/features/design-docs/ui/plural.ts';
import { Anchor } from '#/shared/design-system/anchor.tsx';
import { Box } from '#/shared/design-system/box.tsx';
import { Collapse } from '#/shared/design-system/collapse.tsx';
import { Group } from '#/shared/design-system/group.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import type { DesignedRuleInput } from '#backend/app/design-docs/design-doc.ts';
import { writtenIn } from '../../../../change-set.ts';
import { type PartOwner, unitOf } from '../../../../design-doc-edit.ts';
import { valueOf } from '../../../../design-doc-field.ts';
import { tracedTo } from '../../../../design-doc-requirements.ts';
import { ruleKindLabelOf, RULE_KINDS } from '../../../../rules.ts';
import { InlineChips } from '../../../unit-editor/inline-chips.tsx';
import { InlineChoice } from '../../../unit-editor/inline-choice.tsx';
import { InlineMarkdown } from '../../../unit-editor/inline-markdown.tsx';
import { InlineText } from '../../../unit-editor/inline-text.tsx';
import { NewScenarioButton } from '../../../unit-editor/new-buttons.tsx';
import { RemoveButton } from '../../../unit-editor/remove-button.tsx';
import { useUnitEditing } from '../../../unit-editor/unit-editing.ts';
import { useWritableUnit } from '../../../unit-editor/writable-unit.ts';
import { ChangeBadge } from '../../change-badge.tsx';
import type { ChangeListItem } from '../../change-list-items.ts';
import { useChangeMarks } from '../../change-marks-context.ts';
import { useDesignDocument } from '../../design-document-context.ts';
import { useElementNavigation } from '../../element-navigation.ts';
import { ListTooltip } from '../../element-tooltip.tsx';
import { useGlanceReading } from '../../glance-reading.ts';
import { writtenByHuman, humanText, WrittenBy } from '../../human-mark.tsx';
import { MarkdownReading } from '../../markdown-reading.tsx';
import { SCENARIO_COLUMN_ID } from '../scenario-column.tsx';
import { useScenarioFocus } from '../scenario-focus.tsx';
import classes from './rule-cards.module.css';

export function RuleCards({
  items,
  owner = null,
}: {
  items: ChangeListItem[];
  owner?: PartOwner | null;
}) {
  return (
    <ul className={classes.list}>
      {items.map((item) => (
        <RuleCard
          key={`${item.change}:${item.key ?? item.label}`}
          item={item}
          owner={owner}
        />
      ))}
    </ul>
  );
}

function RuleCard({
  item,
  owner,
}: {
  item: ChangeListItem;
  owner: PartOwner | null;
}) {
  const {
    change,
    label,
    path,
    description,
    scenarios,
    scenarioNames,
    classification,
    needs,
  } = item;
  const id = item.key ?? label;
  const { has, select } = useElementNavigation();
  const focus = useScenarioFocus();
  const writable = useWritableUnit(
    owner === null ? null : { kind: 'rule', id, owner },
  );
  const rule = writable?.unit as DesignedRuleInput | null | undefined;
  const document = useUnitEditing()?.document;
  const needChoices =
    document === undefined
      ? []
      : writtenIn(document.needs).map((need) => ({
          value: need.id,
          label: valueOf(need.name) ?? need.id,
        }));
  const doc = useDesignDocument();
  const designed =
    doc === null || owner === null
      ? null
      : (unitOf(doc, { kind: 'rule', id, owner }) as DesignedRuleInput | null);
  const kind = [designed?.kind];
  const whole = [designed?.name];
  const removed = change === 'removed' || undefined;
  const marked = useChangeMarks() && change !== 'unchanged';
  return (
    <li className={classes.card} data-change={marked ? change : undefined}>
      <span className={classes.change}>
        <ChangeBadge change={change} inline />
      </span>
      <span className={classes.mark} aria-hidden="true">
        <IconScale size={18} />
      </span>
      <div className={classes.body}>
        <div className={classes.head}>
          <span className={classes.titleLine}>
            {path !== null && has(path) ? (
              <WrittenBy fields={whole}>
                <UnstyledButton
                  className={classes.title}
                  data-link
                  data-removed={removed}
                  onClick={() => select(path)}
                >
                  {label}
                </UnstyledButton>
              </WrittenBy>
            ) : writable !== null && writable.state === 'added' ? (
              <InlineText
                label="Name"
                human={writtenByHuman(whole)}
                value={label}
                className={clsx(classes.title, humanText(whole))}
                onSave={(name) => writable.save({ name })}
              />
            ) : (
              <WrittenBy fields={whole}>
                <span className={classes.title} data-removed={removed}>
                  {label}
                </span>
              </WrittenBy>
            )}
          </span>
          {owner !== null && (
            <Group gap={2} wrap="nowrap" className={classes.actions}>
              <NewScenarioButton owner={{ ...owner, rule: id }} icon />
              <RemoveButton unit={{ kind: 'rule', id, owner }} />
            </Group>
          )}
        </div>
        {writable === null ? (
          classification !== undefined && (
            <WrittenBy fields={kind}>
              <span className={classes.classification}>{classification}</span>
            </WrittenBy>
          )
        ) : (
          <InlineChoice
            label="Kind"
            human={writtenByHuman(kind)}
            value={valueOf(rule?.kind) ?? null}
            data={RULE_KIND_CHOICES}
            className={clsx(classes.classification, humanText(kind))}
            onSave={(chosen) => writable.save({ kind: chosen })}
          >
            {classification ?? 'Not classified'}
          </InlineChoice>
        )}
        {writable === null ? (
          description !== undefined && (
            <Folded>
              <WrittenBy fields={[designed?.description]}>
                <div className={classes.description}>
                  <MarkdownReading markdown={description} />
                </div>
              </WrittenBy>
            </Folded>
          )
        ) : (
          <Folded>
            <div
              className={clsx(
                classes.description,
                humanText([designed?.description]),
              )}
            >
              <InlineMarkdown
                label="Description"
                human={writtenByHuman([designed?.description])}
                value={valueOf(rule?.description) ?? ''}
                onSave={(text) => writable.save({ description: text })}
              >
                {(valueOf(rule?.description) ?? '').trim() === '' ? (
                  <Text span size="sm" c="dimmed" fs="italic">
                    No description
                  </Text>
                ) : (
                  <MarkdownReading
                    markdown={valueOf(rule?.description) ?? ''}
                  />
                )}
              </InlineMarkdown>
            </div>
          </Folded>
        )}
        {writable === null || needChoices.length === 0 ? (
          needs !== undefined && (
            <WrittenBy fields={[designed?.needs]}>
              <span className={classes.needs}>{tracedTo(needs)}</span>
            </WrittenBy>
          )
        ) : (
          <InlineChips
            label="Needs it answers"
            human={writtenByHuman([designed?.needs])}
            value={valueOf(rule?.needs) ?? []}
            data={needChoices}
            className={clsx(classes.needs, humanText([designed?.needs]))}
            onSave={(chosen) => writable.save({ needs: chosen })}
          >
            {tracedTo(needs ?? [])}
          </InlineChips>
        )}
        {scenarios !== undefined && (
          <ListTooltip
            title={label}
            label="Scenarios"
            items={scenarioNames ?? []}
          >
            <Anchor
              href={`#${SCENARIO_COLUMN_ID}`}
              underline="never"
              className={classes.scenarios}
              data-active={focus?.rule === id || undefined}
              onClick={(event) => {
                if (focus === null) return;
                event.preventDefault();
                focus.showRule(id);
              }}
            >
              <span className={classes.dots} aria-hidden="true">
                <span />
                <span />
              </span>
              {counted(scenarios, 'scenario')}
              <IconArrowRight size={12} aria-hidden />
            </Anchor>
          </ListTooltip>
        )}
      </div>
    </li>
  );
}

function Folded({ children }: { children: ReactNode }) {
  const glance = useGlanceReading();
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!glance) return children;
  return (
    <div>
      <Collapse id={id} expanded={open}>
        <Box pb={4}>{children}</Box>
      </Collapse>
      <Anchor
        component="button"
        type="button"
        fz="xs"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Hide' : 'Show description'}
      </Anchor>
    </div>
  );
}

const RULE_KIND_CHOICES = RULE_KINDS.map((kind) => ({
  value: kind,
  label: ruleKindLabelOf(kind) ?? kind,
}));
