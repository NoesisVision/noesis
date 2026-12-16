import { IconListDetails } from '@tabler/icons-react';
import { Panel } from '@xyflow/react';
import { type ReactNode, useState } from 'react';
import { ActionIcon } from '#/shared/design-system/action-icon.tsx';
import { Tooltip } from '#/shared/design-system/tooltip.tsx';
import classes from './details-dock.module.css';

export function DetailsDock({
  folded,
  onUnfold,
  subject,
  wide = false,
  children,
}: {
  folded: boolean;
  onUnfold: () => void;
  subject: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const unfold = `Show the details of ${subject}`;
  return (
    <Panel
      position="top-right"
      className={`nowheel nopan ${classes.dock}`}
      data-part="details-dock"
      data-folded={folded || undefined}
      data-wide={wide || undefined}
    >
      <section aria-label="Selection" className={classes.panel} inert={folded}>
        {children}
      </section>
      <Tooltip label={unfold} position="left">
        <ActionIcon
          variant="default"
          size={44}
          className={classes.button}
          aria-label={unfold}
          aria-expanded={false}
          inert={!folded}
          onClick={onUnfold}
        >
          <IconListDetails size={20} stroke={1.7} aria-hidden />
        </ActionIcon>
      </Tooltip>
    </Panel>
  );
}

export function useDetailsFold(selected: string | null) {
  const [folded, setFolded] = useState(false);
  const [readOf, setReadOf] = useState(selected);
  if (selected !== readOf) {
    setReadOf(selected);
    if (selected !== null && folded) setFolded(false);
  }
  return {
    folded,
    fold: () => setFolded(true),
    unfold: () => setFolded(false),
  };
}
