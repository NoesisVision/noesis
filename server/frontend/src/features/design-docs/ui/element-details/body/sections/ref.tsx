import type { ReactNode } from 'react';
import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import { Text } from '#/shared/design-system/text.tsx';
import { QualifiedName } from '#/shared/ui/qualified-name.tsx';
import { ElementTooltip } from '../../element-tooltip.tsx';

export function Ref({
  change,
  name,
  interactive,
  qualified,
}: {
  change: OutlineChange;
  name: string | undefined;
  interactive?: boolean;
  qualified?: boolean;
}): ReactNode {
  if (!name) return null;
  const text = (content: ReactNode) => (
    <Text
      component="span"
      display="block"
      lts={0.5}
      c={interactive ? 'var(--mantine-color-brand-light-color)' : undefined}
      size="sm"
      td={change === 'removed' ? 'line-through' : undefined}
      key={name}
    >
      {content}
    </Text>
  );
  return qualified ? (
    <ElementTooltip name={name}>
      {text(<QualifiedName name={name} />)}
    </ElementTooltip>
  ) : (
    text(name)
  );
}
