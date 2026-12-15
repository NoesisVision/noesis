import { IconArrowUpRight } from '@tabler/icons-react';
import { KindIcon } from '#/features/design-docs/element-reader.ts';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Text } from '#/shared/design-system/text.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import type { ModelSlots, WalkStep } from '../../system-model-exploration.ts';
import { SlotTree } from './slot-tree.tsx';
import { type Elements, kindOf, TypeWords } from './slot-words.tsx';
import classes from './slot-explorer.module.css';

export function SlotExplorer({
  root,
  slots,
  elements,
  onGoTo,
}: {
  root: WalkStep;
  slots: ModelSlots;
  elements: Elements;
  onGoTo?: () => void;
}) {
  const rootElement = elements.get(root.type);
  const goToLabel = `Go to ${root.typeName} on the diagram`;
  return (
    <div className={classes.explorer}>
      <div className={classes.head}>
        <div className={classes.title}>
          {rootElement !== undefined && (
            <KindIcon
              kind={rootElement.kind}
              pattern={rootElement.pattern}
              size={16}
            />
          )}
          <span className={classes.titleType}>
            <TypeWords step={root} />
          </span>
          {onGoTo !== undefined && (
            <Tooltip label={goToLabel}>
              <ActionIcon
                variant="subtle"
                size="sm"
                aria-label={goToLabel}
                onClick={onGoTo}
              >
                <IconArrowUpRight size={14} stroke={2} aria-hidden />
              </ActionIcon>
            </Tooltip>
          )}
        </div>
        <Text component="span" fz="xs" c="dimmed">
          {kindOf(root.type, elements)}
        </Text>
      </div>
      <SlotTree root={root} slots={slots} elements={elements} />
    </div>
  );
}
