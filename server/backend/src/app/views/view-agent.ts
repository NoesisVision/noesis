import type { z } from 'zod';

export interface ViewTool {
  name: string;
  description: string;
  input: z.ZodObject;
  run: (input: unknown) => { text: string; refused: boolean };
}

export interface ViewQuestion {
  message: string;
  earlier: readonly { from: 'user' | 'agent'; text: string }[];
  slices: readonly { id: string; name: string }[];
  open: readonly string[];
  allowsMany: boolean;
  tools: readonly ViewTool[];
  signal: AbortSignal;
}

export type ViewAgentStep =
  | { kind: 'text'; text: string }
  | { kind: 'working'; tool: string | null };

export interface ViewAgentFailure {
  kind: 'failed';
  reason:
    | 'no_system_model'
    | 'claude_not_found'
    | 'not_signed_in'
    | 'rate_limited'
    | 'stopped_working';
}

export interface ViewAgent {
  answer(
    question: ViewQuestion,
  ): AsyncIterable<ViewAgentStep | ViewAgentFailure>;
}
