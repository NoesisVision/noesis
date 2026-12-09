import { IconListDetails } from '@tabler/icons-react';
import { type ReactNode, useId } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { ScrollArea } from '#/shared/design-system/scroll-area.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { EdgeToggle } from '#/shared/ui/edge-toggle.tsx';
import classes from './exploration.module.css';

/** The pick of every entry point's run of calls at once. */
export const EVERY_ENTRY = '';

interface Entry {
  id: string;
  name: string;
  /** Its kind's icon, as the model's tree draws it. */
  icon: ReactNode;
  /** How many calls its run makes. */
  calls: number;
}

const callsWord = (count: number) => `${count} call${count === 1 ? '' : 's'}`;

/**
 * A sequence's entry points down its left: one picked, its run of calls
 * drawn alone, or all of them at once. It folds away to the canvas's edge,
 * sliding, by the tab on its edge, as the app's rail does.
 */
export function EntrySidebar({
  entries,
  picked,
  onPick,
  expanded,
  onToggle,
}: {
  entries: readonly Entry[];
  /** An entry point's id, or `EVERY_ENTRY`. */
  picked: string;
  onPick: (entry: string) => void;
  /** Open, or folded away to the canvas's edge. */
  expanded: boolean;
  onToggle: () => void;
}) {
  const list = useId();
  const total = entries.reduce((sum, { calls }) => sum + calls, 0);
  // Named as the app's rail names its rows, without the frames' "From":
  // the panel's heading says what they are.
  const row = (id: string, name: string, icon: ReactNode, calls: number) => (
    <li key={id}>
      <UnstyledButton
        className={classes.entry}
        aria-current={id === picked || undefined}
        onClick={() => onPick(id)}
      >
        <span className={classes.entryIcon} aria-hidden>
          {icon}
        </span>
        <span className={classes.entryName}>{name}</span>
        <span className={classes.entryCalls}>{callsWord(calls)}</span>
      </UnstyledButton>
    </li>
  );
  return (
    <div className={classes.entries} data-collapsed={!expanded || undefined}>
      <div className={classes.entriesClip}>
        <nav
          id={list}
          aria-label="Entry points"
          className={classes.entriesPanel}
          // Folded, it is out of reach as well as out of sight.
          inert={!expanded}
        >
          <Box component="h3" className={classes.entriesTitle}>
            Entry points
          </Box>
          <ScrollArea className={classes.entriesScroll} type="auto">
            <ul className={classes.entriesList}>
              {row(
                EVERY_ENTRY,
                `All ${entries.length} entry points`,
                <IconListDetails size={16} stroke={1.7} />,
                total,
              )}
              {entries.map(({ id, name, icon, calls }) =>
                row(id, name, icon, calls),
              )}
            </ul>
          </ScrollArea>
        </nav>
      </div>
      <EdgeToggle
        expanded={expanded}
        label={
          expanded ? 'Fold the entry points away' : 'Show the entry points'
        }
        controls={list}
        narrow
        onToggle={onToggle}
      />
    </div>
  );
}
