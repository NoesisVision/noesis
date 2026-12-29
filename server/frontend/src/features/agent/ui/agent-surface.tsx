import { useEffect, useRef } from 'react';
import { useAgentPanel } from '../agent-panel-context.tsx';
import { useAgentSession, useJoinAgentSession } from '../agent.api.ts';
import { AgentDock } from './agent-dock.tsx';

export function AgentSurface() {
  const { placement, shown, engaged } = useAgentPanel();
  const { data: session } = useAgentSession();
  const { mutate: join } = useJoinAgentSession();
  const asked = useRef(false);
  const joining = session?.mode === 'joining';
  const used = engaged || (shown && placement === 'side');
  useEffect(() => {
    if (!used || !joining || asked.current) return;
    asked.current = true;
    join();
  }, [used, joining, join]);

  return shown && placement === 'bar' ? <AgentDock session={session} /> : null;
}
