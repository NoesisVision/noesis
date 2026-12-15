import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Anchor } from '#/shared/design-system/anchor.tsx';
import { DataList } from '#/shared/design-system/data-list.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import {
  RULE_PLACE_KIND,
  type TracedRule,
} from '../../design-doc-requirements.ts';
import classes from './requirements-view.module.css';

export interface ElementLinkProps {
  traced: TracedRule;
  changeId: string;
  docId: string;
}

export function ElementLink({
  traced,
  changeId,
  docId,
  bare = false,
}: ElementLinkProps & {
  bare?: boolean;
}) {
  const { element } = traced;
  return (
    <>
      <Anchor
        inherit
        fw={600}
        className={classes.elementLink}
        renderRoot={(props) => (
          <Link
            {...props}
            to="/changes/$changeId/design-docs/$docId"
            params={{ changeId, docId }}
            search={(prev) => ({ ...prev, view: undefined, node: element.id })}
          />
        )}
      >
        {element.name}
      </Anchor>
      {!bare && (
        <Text span ml={6} fz="xs" c="var(--noesis-secondary-text)">
          {RULE_PLACE_KIND[element.kind]}
        </Text>
      )}
    </>
  );
}

export function RuleFields({
  children,
  ...props
}: {
  children: ReactNode;
  id?: string;
  hidden?: boolean;
}) {
  return (
    <DataList
      gap={6}
      mt="xs"
      mb="sm"
      classNames={{ root: classes.fields, item: classes.field }}
      {...props}
    >
      {children}
    </DataList>
  );
}

export function RuleField({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  return (
    <DataList.Item>
      <DataList.ItemLabel fw={600} c="var(--noesis-secondary-text)">
        {name}
      </DataList.ItemLabel>
      <DataList.ItemValue miw={0}>{children}</DataList.ItemValue>
    </DataList.Item>
  );
}
