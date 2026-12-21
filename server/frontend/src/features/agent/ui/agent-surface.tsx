import { useEffect, useRef } from 'react';
import type { AgentEntry } from '#backend/app/agent/agent-session.ts';
import { useAgentPanel } from '../agent-panel-context.tsx';
import { useAgentSession, useJoinAgentSession } from '../agent.api.ts';
import { AgentBar } from './agent-bar.tsx';
import { AgentCard } from './agent-card.tsx';

function callsForAttention(entry: AgentEntry | undefined): boolean {
  if (entry === undefined) return false;
  return (
    entry.kind === 'assistant' ||
    entry.kind === 'question' ||
    entry.kind === 'permission' ||
    (entry.kind === 'note' && entry.severity === 'error')
  );
}

export function AgentSurface() {
  const { placement, open, opened } = useAgentPanel();
  const { data: session } = useAgentSession();
  const { mutate: join } = useJoinAgentSession();
  const asked = useRef(false);
  const joining = session?.mode === 'joining';
  useEffect(() => {
    if (!opened || !joining || asked.current) return;
    asked.current = true;
    join();
  }, [opened, joining, join]);
  const last = session?.entries.at(-1);
  const lastId = last?.id;
  const seen = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (lastId === undefined || seen.current === lastId) return;
    const first = seen.current === undefined;
    seen.current = lastId;
    if (!first && callsForAttention(last)) open();
  }, [lastId, last, open]);

  return placement === 'card' ? (
    <AgentCard session={session} />
  ) : (
    <AgentBar session={session} />
  );
}
