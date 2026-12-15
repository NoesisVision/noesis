import { IconMinimize } from '@tabler/icons-react';
import { createContext, use } from 'react';
import { UnstyledButton } from '#/shared/design-system/unstyled-button.tsx';
import classes from './shell-fullscreen.module.css';

interface ShellFullscreen {
  fullscreen: boolean;
  toggle: () => void;
}

export const ShellFullscreenContext = createContext<ShellFullscreen>({
  fullscreen: false,
  toggle: () => {},
});

export function ExitFullscreenButton() {
  const { fullscreen, toggle } = use(ShellFullscreenContext);
  if (!fullscreen) return null;
  return (
    <UnstyledButton className={classes.exit} onClick={toggle}>
      <IconMinimize size={16} stroke={1.8} aria-hidden />
      Exit full screen
    </UnstyledButton>
  );
}
