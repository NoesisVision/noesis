import type { Handler } from '#backend/app/handler';
import type { AgentHost } from './agent-host';
import type { AgentUsage } from './agent-settings';

export type FindAgentUsageHandler = Handler<void, AgentUsage | null>;

export function findAgentUsageHandler(agent: AgentHost): FindAgentUsageHandler {
  return { handle: () => agent.usage() };
}
