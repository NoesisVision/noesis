import { type CSSProperties, type ReactNode, useId } from 'react';
import { Box } from '#/shared/design-system/box.tsx';
import { ScrollArea } from '#/shared/design-system/scroll-area.tsx';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import { EdgeToggle } from '#/shared/ui/edge-toggle.tsx';
import classes from './side-list.module.css';

export interface SideEntry {
  id: string;
  name: string;
  icon: ReactNode;
  note: string;
  depth?: number;
}

export function SideList({
  title,
  entries,
  picked,
  onPick,
  expanded,
  onToggle,
  order = 3,
}: {
  title: string;
  order?: 2 | 3;
  entries: readonly SideEntry[];
  picked: string;
  onPick: (entry: string) => void;
  expanded: boolean;
  onToggle: () => void;
}) {
  const list = useId();
  return (
    <div className={classes.entries} data-collapsed={!expanded || undefined}>
      <div className={classes.entriesClip}>
        <nav
          id={list}
          aria-label={title}
          className={classes.entriesPanel}
          inert={!expanded}
        >
          <Box component={`h${order}`} className={classes.entriesTitle}>
            {title}
          </Box>
          <ScrollArea className={classes.entriesScroll} type="auto">
            <ul className={classes.entriesList}>
              {entries.map(({ id, name, icon, note, depth = 0 }) => (
                <li key={id}>
                  <UnstyledButton
                    className={classes.entry}
                    aria-current={id === picked || undefined}
                    style={{ '--side-list-depth': depth } as CSSProperties}
                    onClick={() => onPick(id)}
                  >
                    <span className={classes.entryIcon} aria-hidden>
                      {icon}
                    </span>
                    <span className={classes.entryName}>{name}</span>
                    <span className={classes.entryNote}>{note}</span>
                  </UnstyledButton>
                </li>
              ))}
            </ul>
          </ScrollArea>
        </nav>
      </div>
      <EdgeToggle
        expanded={expanded}
        label={
          expanded
            ? `Fold the ${title.toLowerCase()} away`
            : `Show the ${title.toLowerCase()}`
        }
        controls={list}
        narrow
        onToggle={onToggle}
      />
    </div>
  );
}
