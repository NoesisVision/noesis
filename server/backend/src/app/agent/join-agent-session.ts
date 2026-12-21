import type { Handler } from '#backend/app/handler';
import type { AgentHost } from './agent-host';
import type { AgentSession } from './agent-session';

export type JoinAgentSessionHandler = Handler<void, AgentSession>;

export function joinAgentSessionHandler(
  agent: AgentHost,
): JoinAgentSessionHandler {
  return {
    handle: () => {
      agent.join();
      return Promise.resolve(agent.transcript.view());
    },
  };
}
