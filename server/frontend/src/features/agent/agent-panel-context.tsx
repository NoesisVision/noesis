import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useMemo,
  useState,
} from 'react';
import { useLocalStorage } from '#/shared/design-system/hooks.ts';

type AgentPlacement = 'bar' | 'side';

interface AgentPanel {
  placement: AgentPlacement;
  showSide: () => void;
  showBar: () => void;
  toggleSide: () => void;
  shown: boolean;
  toggleShown: () => void;
  open: () => void;
  engaged: boolean;
  engage: () => void;
  focusRequest: number;
}

const noop = () => {};

const AgentPanelContext = createContext<AgentPanel>({
  placement: 'bar',
  showSide: noop,
  showBar: noop,
  toggleSide: noop,
  shown: true,
  toggleShown: noop,
  open: noop,
  engaged: false,
  engage: noop,
  focusRequest: 0,
});

export function AgentPanelProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useLocalStorage<string>({
    key: 'noesis.agent.placement',
    defaultValue: 'bar',
    getInitialValueInEffect: false,
  });
  const placement: AgentPlacement = stored === 'side' ? 'side' : 'bar';
  const [shown, setShown] = useLocalStorage<boolean>({
    key: 'noesis.agent.shown',
    defaultValue: true,
    getInitialValueInEffect: false,
  });
  const [engaged, setEngaged] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const engage = useCallback(() => setEngaged(true), []);
  const open = useCallback(() => {
    setShown(true);
    setEngaged(true);
    setFocusRequest((count) => count + 1);
  }, [setShown]);
  const toggleShown = useCallback(() => {
    if (shown) setShown(false);
    else open();
  }, [shown, setShown, open]);
  const showSide = useCallback(() => {
    setStored('side');
    open();
  }, [setStored, open]);
  const showBar = useCallback(() => setStored('bar'), [setStored]);
  const toggleSide = useCallback(
    () => (placement === 'side' ? showBar() : showSide()),
    [placement, showBar, showSide],
  );
  const value = useMemo(
    () => ({
      placement,
      showSide,
      showBar,
      toggleSide,
      shown,
      toggleShown,
      open,
      engaged,
      engage,
      focusRequest,
    }),
    [
      placement,
      showSide,
      showBar,
      toggleSide,
      shown,
      toggleShown,
      open,
      engaged,
      engage,
      focusRequest,
    ],
  );
  return <AgentPanelContext value={value}>{children}</AgentPanelContext>;
}

export function useAgentPanel(): AgentPanel {
  return use(AgentPanelContext);
}
