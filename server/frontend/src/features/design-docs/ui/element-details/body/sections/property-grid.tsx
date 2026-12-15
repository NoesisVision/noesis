import type { ReactNode } from 'react';
import { Grid } from '#/shared/design-system/grid.tsx';
import type { PartOwner } from '../../../../design-doc-edit.ts';
import type { ChangeListItem } from '../../change-list-items.ts';
import { StateCard } from './behaviors-section.tsx';

const BREAKPOINTS = {
  xs: '440px',
  sm: '660px',
  md: '880px',
  lg: '1100px',
  xl: '1320px',
};
const SPAN = { base: 12, xs: 6, sm: 4, md: 3 };

export function BoxGrid({
  cells,
}: {
  cells: { key: string; content: ReactNode }[];
}) {
  return (
    <Grid type="container" breakpoints={BREAKPOINTS} gap={10}>
      {cells.map(({ key, content }) => (
        <Grid.Col key={key} span={SPAN}>
          {content}
        </Grid.Col>
      ))}
    </Grid>
  );
}

export function PropertyGrid({
  items,
  owner = null,
}: {
  items: ChangeListItem[];
  owner?: PartOwner | null;
}) {
  return <StateCard items={items} owner={owner} />;
}
