import { Outlet } from '@tanstack/react-router';
import { useMemo } from 'react';
import { AppShell } from '#/shared/design-system/app-shell';
import {
  useDisclosure,
  useFullscreenElement,
  useLocalStorage,
} from '#/shared/design-system/hooks';
import {
  ExitFullscreenButton,
  ShellFullscreenContext,
} from '#/shared/ui/shell-fullscreen.tsx';
import { useActiveRoute } from './navigation/use-active-route.ts';
import { Rail } from './rail';
import { TopBar } from './top-bar';
import classes from './shell-layout.module.css';

export function ShellLayout() {
  const [navbarOpened, navbar] = useDisclosure(false);
  const [railCollapsed, setRailCollapsed] = useLocalStorage<boolean>({
    key: 'noesis.rail-collapsed',
    defaultValue: false,
    getInitialValueInEffect: false,
  });
  const collapsed = railCollapsed && !navbarOpened;
  const { activeItem } = useActiveRoute();
  const { ref, toggle, fullscreen } = useFullscreenElement<HTMLElement>();
  const shellFullscreen = useMemo(
    () => ({
      fullscreen,
      toggle: () => void toggle().catch(() => {}),
    }),
    [fullscreen, toggle],
  );

  return (
    <AppShell
      header={{ height: 48 }}
      navbar={{
        width: collapsed ? 64 : 268,
        breakpoint: 'md',
        collapsed: { mobile: !navbarOpened },
      }}
      padding="lg"
    >
      <AppShell.Header withBorder={false}>
        <ShellFullscreenContext value={shellFullscreen}>
          <TopBar navbarOpened={navbarOpened} onToggleNavbar={navbar.toggle} />
        </ShellFullscreenContext>
      </AppShell.Header>
      <AppShell.Navbar withBorder={false}>
        <Rail
          collapsed={collapsed}
          onToggle={() => setRailCollapsed((folded) => !folded)}
          onNavigate={navbar.close}
        />
      </AppShell.Navbar>
      <AppShell.Main
        ref={ref}
        className={classes.main}
        data-page-tone={activeItem?.tone}
      >
        <ShellFullscreenContext value={shellFullscreen}>
          <Outlet />
          <ExitFullscreenButton />
        </ShellFullscreenContext>
      </AppShell.Main>
    </AppShell>
  );
}
