import { IconBraces, IconLink, IconScale } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { KindIcon } from '#/features/design-docs/ui/model-tree/kind-icon.tsx';
import type { OutlineKind } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { List } from '#/shared/design-system/list.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { shortName } from '#/shared/ui/qualified-name.tsx';
import { NewRuleButton } from '../../../unit-editor/new-buttons.tsx';
import { useWritableUnit } from '../../../unit-editor/writable-unit.ts';
import type { ChangeListItem } from '../../change-list-items.ts';
import { useElementNavigation } from '../../element-navigation.ts';
import { type ElementRef, partOwnerOf } from '../../element-ref.ts';
import { DetailSection } from './detail-section.tsx';
import { PropertyGrid } from './property-grid.tsx';
import { Ref } from './ref.tsx';
import { RuleCards } from './rule-cards.tsx';
import classes from './change-list-section.module.css';

interface ChangeListSectionProps {
  element: ElementRef;
  title: string;
  kind: OutlineKind;
  items: ChangeListItem[];
}

export function ChangeListSection({
  element,
  title,
  kind,
  items,
}: ChangeListSectionProps) {
  const { has, select } = useElementNavigation();
  const owner = partOwnerOf(element);
  const writable = useWritableUnit(
    kind === 'rule' && owner !== null
      ? { kind: owner.kind, id: owner.id }
      : null,
  );
  if (items.length === 0 && writable === null) return null;
  const qualified = kind === 'building_block';
  const sortKey = (label: string) =>
    qualified ? shortName(label).type : label;
  const sorted =
    kind === 'rule' || kind === 'behavior' || kind === 'property'
      ? items
      : [...items].sort((a, b) =>
          sortKey(a.label).localeCompare(sortKey(b.label)),
        );

  return (
    <DetailSection
      title={title}
      count={items.length}
      icon={SECTION_ICONS[kind] ?? <KindIcon kind={kind} pattern={null} />}
    >
      {kind === 'property' ? (
        <PropertyGrid items={sorted} owner={owner} />
      ) : kind === 'rule' ? (
        <Stack gap={10}>
          {sorted.length === 0 ? (
            writable === null && (
              <Text size="sm" c="dimmed">
                No rules yet.
              </Text>
            )
          ) : (
            <RuleCards items={sorted} owner={owner} />
          )}
          {writable !== null && owner?.kind === 'behavior' && (
            <NewRuleButton owner={owner} />
          )}
        </Stack>
      ) : (
        <List listStyleType="none" spacing="xs" size="sm" center pl={0}>
          {sorted.map(({ change, label, path, description }) => (
            <List.Item key={`${change}:${label}`}>
              {path !== null && has(path) ? (
                <UnstyledButton
                  className={classes.item}
                  onClick={() => select(path)}
                >
                  <span className={classes.mark} aria-hidden="true">
                    <IconLink size={12} />
                  </span>
                  <Ref
                    change={change}
                    name={label}
                    interactive
                    qualified={qualified}
                  />
                </UnstyledButton>
              ) : (
                <Ref change={change} name={label} qualified={qualified} />
              )}
              {description !== undefined && (
                <Text component="span" display="block" size="xs" c="dimmed">
                  {description}
                </Text>
              )}
            </List.Item>
          ))}
        </List>
      )}
    </DetailSection>
  );
}

const SECTION_ICONS: Partial<Record<OutlineKind, ReactNode>> = {
  property: <IconBraces />,
  rule: <IconScale />,
};

ChangeListSection.shows = ({ items, kind, element }: ChangeListSectionProps) =>
  items.length > 0 || (kind === 'rule' && partOwnerOf(element) !== null);
