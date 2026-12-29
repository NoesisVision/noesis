import type { AgentUsage, ChangeAgentSettings } from './agent-settings';
import type { AgentTranscript } from './agent-transcript';
import type { SendAgentMessage } from './send-agent-message';

export interface AgentHost {
  readonly transcript: AgentTranscript;
  join(): void;
  send(message: SendAgentMessage): Promise<void>;
  answer(toolUseId: string, answers: Record<string, string>): Promise<void>;
  decide(
    toolUseId: string,
    decision: 'allow' | 'allowAlways' | 'deny',
  ): Promise<void>;
  interrupt(): Promise<void>;
  /** Changes what the page may choose; a host that cannot does nothing. */
  configure(change: ChangeAgentSettings): Promise<void>;
  /** What the session has used; null where there is no session to ask. */
  usage(): Promise<AgentUsage | null>;
  stop(): Promise<void>;
}
