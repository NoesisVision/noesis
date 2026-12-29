import type { Handler } from '#backend/app/handler';
import type { AgentHost } from './agent-host';
import type { AgentSession } from './agent-session';
import type { ChangeAgentSettings } from './agent-settings';

export type ChangeAgentSettingsHandler = Handler<
  ChangeAgentSettings,
  AgentSession
>;

export function changeAgentSettingsHandler(
  agent: AgentHost,
): ChangeAgentSettingsHandler {
  return {
    async handle(change) {
      await agent.configure(change);
      return agent.transcript.view();
    },
  };
}
