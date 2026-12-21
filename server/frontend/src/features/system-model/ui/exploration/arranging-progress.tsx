import { Box } from '#/shared/design-system/box.tsx';
import { Progress } from '#/shared/design-system/progress.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { type Store, useStoreValue } from '#/shared/store.ts';
import classes from './exploration.module.css';

const asIs = (spent: number | null) => spent;

export function ArrangingProgress({
  arranged,
  count,
}: {
  arranged: Pick<Store<number | null>, 'get' | 'subscribe'>;
  count: number;
}) {
  const spent = useStoreValue(arranged, asIs);
  if (spent === null) return null;
  return (
    <Box className={classes.arranging} data-part="arranging">
      <Text component="output" fz="sm">
        {`Arranging ${count} elements…`}
      </Text>
      <Progress
        value={Math.round(spent * 100)}
        size="xs"
        aria-label="Arranging the diagram"
      />
    </Box>
  );
}
