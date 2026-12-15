import { useId } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { Checkbox } from '#/shared/design-system/checkbox.tsx';
import { Stack } from '#/shared/design-system/stack.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import {
  RELATIONS,
  type RelationKind,
} from '../../system-model-exploration.ts';
import classes from './exploration.module.css';

interface Row {
  kinds: readonly RelationKind[];
  label: string;
}
const ROWS: readonly Row[] = RELATIONS.flatMap(({ kind, label }): Row[] => {
  if (kind === 'contains' || kind === 'isPartOf' || kind === 'output')
    return [];
  if (kind === 'input')
    return [{ kinds: ['input', 'output'], label: 'Input and output' }];
  return [{ kinds: [kind], label }];
});

export function RelationList({
  shown,
  onShow,
}: {
  shown: ReadonlySet<RelationKind>;
  onShow: (shown: ReadonlySet<RelationKind>) => void;
}) {
  const title = useId();
  return (
    <Box component="section" aria-labelledby={title}>
      <Text
        id={title}
        pt={6}
        px="sm"
        pb={8}
        fz="sm"
        fw={600}
        className={classes.head}
      >
        Relations
      </Text>
      <Stack gap={0} py={6}>
        {ROWS.map(({ kinds, label }) => (
          <Checkbox
            key={label}
            px="sm"
            py={7}
            size="xs"
            className={classes.row}
            label={label}
            checked={kinds.some((kind) => shown.has(kind))}
            onChange={(event) => {
              const next = new Set(shown);
              for (const kind of kinds)
                if (event.currentTarget.checked) next.add(kind);
                else next.delete(kind);
              onShow(next);
            }}
          />
        ))}
      </Stack>
    </Box>
  );
}
