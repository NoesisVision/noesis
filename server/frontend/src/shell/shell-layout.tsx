import { Outlet } from '@tanstack/react-router';
import { useMemo } from 'react';
import {
  AgentPanelProvider,
  useAgentPanel,
} from '#/features/agent/agent-panel-context.tsx';
import { useAgentPlace } from '#/features/agent/agent-place.ts';
import { AgentSide } from '#/features/agent/ui/agent-side.tsx';
import { AgentSurface } from '#/features/agent/ui/agent-surface.tsx';
import { useSetupOnOpen } from '#/features/agent/use-setup-on-open.ts';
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
import { useGraphChanges } from './use-graph-changes.ts';
import classes from './shell-layout.module.css';

export function ShellLayout() {
  return (
    <AgentPanelProvider>
      <ShellFrame />
    </AgentPanelProvider>
  );
}

function ShellFrame() {
  useGraphChanges();
  useSetupOnOpen();
  const [navbarOpened, navbar] = useDisclosure(false);
  const { placement, shown: agentOpen } = useAgentPanel();
  const { shown: agentShown } = useAgentPlace();
  const [railCollapsed, setRailCollapsed] = useLocalStorage<boolean>({
    key: 'noesis.rail-collapsed',
    defaultValue: false,
    getInitialValueInEffect: false,
  });
  const collapsed = railCollapsed && !navbarOpened;
  const side = agentShown && agentOpen && placement === 'side';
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
      aside={{
        width: 400,
        breakpoint: 'md',
        collapsed: { desktop: !side, mobile: !side },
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
          {agentShown && <AgentSurface />}
        </ShellFullscreenContext>
      </AppShell.Main>
      {agentShown && (
        <AppShell.Aside withBorder inert={!side}>
          <AgentSide />
        </AppShell.Aside>
      )}
    </AppShell>
  );
}
