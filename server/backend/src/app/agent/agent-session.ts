import { z } from 'zod';
import { AgentSettings } from './agent-settings';
import { AgentTask } from './agent-task';

export const AgentMode = z.enum(['own', 'joining', 'joined']);
export type AgentMode = z.infer<typeof AgentMode>;

export const AgentStatus = z.enum([
  'starting',
  'idle',
  'working',
  'waiting',
  'stopped',
  'failed',
]);
export type AgentStatus = z.infer<typeof AgentStatus>;

export const AgentAttachment = z.object({
  name: z.string().min(1),
  path: z.string().min(1),
});
export type AgentAttachment = z.infer<typeof AgentAttachment>;

export const AgentQuestion = z.object({
  question: z.string(),
  header: z.string(),
  multiSelect: z.boolean(),
  options: z.array(z.object({ label: z.string(), description: z.string() })),
});
export type AgentQuestion = z.infer<typeof AgentQuestion>;

export const PermissionDecision = z.enum(['allow', 'allowAlways', 'deny']);
export type PermissionDecision = z.infer<typeof PermissionDecision>;

const entry = { id: z.string(), at: z.iso.datetime() };

export const AgentEntry = z.discriminatedUnion('kind', [
  z.object({
    ...entry,
    kind: z.literal('user'),
    text: z.string(),
    attachments: z.array(AgentAttachment),
    task: AgentTask.nullable(),
    starts: z.boolean(),
  }),
  z.object({
    ...entry,
    kind: z.literal('assistant'),
    text: z.string(),
    streaming: z.boolean(),
  }),
  z.object({
    ...entry,
    kind: z.literal('tool'),
    toolUseId: z.string(),
    where: z.enum(['here', 'terminal']),
    tool: z.string(),
    summary: z.string(),
    state: z.enum(['running', 'done', 'failed']),
  }),
  z.object({
    ...entry,
    kind: z.literal('question'),
    toolUseId: z.string(),
    questions: z.array(AgentQuestion),
    answers: z.record(z.string(), z.string()).nullable(),
  }),
  z.object({
    ...entry,
    kind: z.literal('permission'),
    toolUseId: z.string(),
    tool: z.string(),
    summary: z.string(),
    detail: z.string(),
    decision: PermissionDecision.nullable(),
  }),
  z.object({
    ...entry,
    kind: z.literal('note'),
    text: z.string(),
    severity: z.enum(['info', 'error']),
  }),
]);
export type AgentEntry = z.infer<typeof AgentEntry>;

export const AgentSession = z.object({
  mode: AgentMode,
  status: AgentStatus,
  sessionId: z.string().nullable(),
  hint: z.string().nullable(),
  joinCommand: z.string().nullable(),
  settings: AgentSettings.nullable().describe(
    "null where the session is not the page's own, as a joined terminal.",
  ),
  entries: z.array(AgentEntry),
});
export type AgentSession = z.infer<typeof AgentSession>;
