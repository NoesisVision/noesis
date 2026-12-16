import { Box } from '#/shared/design-system/box.tsx';
import { Popover } from '#/shared/design-system/popover.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import type { HowMuchDrawn } from '../../system-model-exploration.ts';
import { PickerContents } from './exploration-picker.tsx';
import { useThemedSurface } from './themes/diagram-theme-context.ts';
import classes from './exploration.module.css';

export interface QuickAddSpot {
  left: number;
  top: number;
}

export function QuickAdd({
  spot,
  drawn,
  total,
  document,
  isShown,
  onPick,
  onAddAll,
  onClear,
  onClose,
}: {
  spot: QuickAddSpot | null;
  drawn: number;
  total: number;
  document: DesignDocumentInput;
  isShown: (id: string) => HowMuchDrawn;
  onPick: (id: string) => void;
  onAddAll: () => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const surface = useThemedSurface(
    'quick-add',
    `nowheel nopan ${classes.picker}`,
  );
  return (
    <Popover
      opened={spot !== null}
      onChange={(opened) => {
        if (!opened) onClose();
      }}
      position="bottom-start"
      offset={4}
      middlewares={{ flip: true, shift: { crossAxis: true, padding: 16 } }}
      width="min(480px, calc(100vw - 32px))"
      shadow="xl"
      trapFocus
      clickOutsideEvents={['pointerdown']}
    >
      <Popover.Target>
        <Box
          className={classes.quickSpot}
          style={{ left: spot?.left ?? 0, top: spot?.top ?? 0 }}
        />
      </Popover.Target>
      <Popover.Dropdown
        p={0}
        aria-label="Add to the exploration here"
        {...surface}
      >
        <PickerContents
          drawn={drawn}
          total={total}
          document={document}
          isShown={isShown}
          onPick={onPick}
          onAddAll={onAddAll}
          onClear={onClear}
          onDone={onClose}
        />
      </Popover.Dropdown>
    </Popover>
  );
}
