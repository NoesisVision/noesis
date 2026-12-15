import { Loader } from '#/shared/design-system/loader.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { ViewPanel } from './view-panel.tsx';
import classes from './loading-panel.module.css';

export function LoadingPanel({ label }: { label: string }) {
  return (
    <ViewPanel className={classes.delayed}>
      <Loader size="md" aria-hidden />
      <Text component="output" c="dimmed">
        {label}
      </Text>
    </ViewPanel>
  );
}
