import { Box } from '#/shared/design-system/box.tsx';
import { Popover } from '#/shared/design-system/popover.tsx';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc.ts';
import type { HowMuchDrawn } from '../../system-model-exploration.ts';
import { PickerContents } from './exploration-picker.tsx';
import { useThemedSurface } from './themes/diagram-theme-context.ts';
import classes from './exploration.module.css';

/** Where on the canvas the reader right-clicked, in its own pixels. */
export interface QuickAddSpot {
  left: number;
  top: number;
}

/*
 * The picker the plus opens, opened instead where the reader right-clicked
 * an empty part of the canvas: the model's tree under a search box, which
 * takes the focus, each element ticked in or out. What is ticked in is put
 * on the diagram there; it stays open until it is shut.
 */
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
  /** How many elements are drawn, and how many the model holds. */
  drawn: number;
  total: number;
  document: DesignDocumentInput;
  /** How much of an element is drawn, with all inside it. */
  isShown: (id: string) => HowMuchDrawn;
  /** A row clicked: the element alone, then with all inside it, then none. */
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
      // Taller than the room under most spots: kept whole in the window,
      // moved up from the spot rather than cut off below it.
      middlewares={{ flip: true, shift: { crossAxis: true, padding: 16 } }}
      // The picker's own width (exploration.module.css): the popover would
      // else set it as wide as its longest line.
      width="min(480px, calc(100vw - 32px))"
      shadow="xl"
      trapFocus
      // The canvas stops a mouse press from reaching the page; a pointer's does.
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
