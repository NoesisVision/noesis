import { List } from '#/shared/design-system/list.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import {
  DESIGN_DECISION,
  DESIGN_DECISION_REASON,
} from '../design-doc-requirements.ts';

export function TracedNeeds({ needs }: { needs: string[] | null }) {
  if (needs === null) return 'unchanged';
  if (needs.length === 0)
    return (
      <>
        {DESIGN_DECISION}
        <Text component="span" c="dimmed" size="sm">
          {' '}
          — {DESIGN_DECISION_REASON}
        </Text>
      </>
    );
  return (
    <List fz="inherit" ps="md">
      {needs.map((need) => (
        <List.Item key={need}>{need}</List.Item>
      ))}
    </List>
  );
}
