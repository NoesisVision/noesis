import { z } from 'zod';

export const AgentEffort = z.enum(['low', 'medium', 'high', 'xhigh', 'max']);
export type AgentEffort = z.infer<typeof AgentEffort>;

export const AgentPermissionMode = z
  .enum(['auto', 'default', 'acceptEdits', 'plan'])
  .describe(
    'auto: Claude decides what needs the person; default: asks before edits and commands; acceptEdits: edits without asking; plan: reads and plans only.',
  );
export type AgentPermissionMode = z.infer<typeof AgentPermissionMode>;

export const AgentModel = z.object({
  value: z.string().min(1),
  label: z.string(),
  description: z.string(),
  efforts: z.array(AgentEffort),
});
export type AgentModel = z.infer<typeof AgentModel>;

export const DEFAULT_MODEL = 'default';

export const AgentSettings = z
  .object({
    model: z.string().min(1),
    effort: AgentEffort.nullable().describe("null: the model's own default."),
    permission: AgentPermissionMode,
    models: z.array(AgentModel),
  })
  .describe('What the page can choose for the session it runs itself.');
export type AgentSettings = z.infer<typeof AgentSettings>;

export const INITIAL_SETTINGS: AgentSettings = {
  model: DEFAULT_MODEL,
  effort: null,
  permission: 'auto',
  models: [],
};

export const ChangeAgentSettings = z.object({
  model: z.string().min(1).optional(),
  effort: AgentEffort.nullable().optional(),
  permission: AgentPermissionMode.optional(),
});
export type ChangeAgentSettings = z.infer<typeof ChangeAgentSettings>;

/** The settings once a change is applied: an effort the new model has not got goes back to the model's own. */
export function settingsAfter(
  settings: AgentSettings,
  change: ChangeAgentSettings,
): AgentSettings {
  const next = { ...settings, ...change };
  const model = next.models.find(({ value }) => value === next.model);
  const effort =
    next.effort !== null &&
    model !== undefined &&
    !model.efforts.includes(next.effort)
      ? null
      : next.effort;
  return { ...next, effort };
}

export const AgentLimit = z.object({
  name: z.string(),
  used: z.number().min(0).max(100).describe('Percent of the window used.'),
  resetsAt: z.string().nullable().describe('When the window resets, ISO 8601.'),
});
export type AgentLimit = z.infer<typeof AgentLimit>;

export const AgentUsage = z.object({
  tokens: z.object({
    input: z.number(),
    output: z.number(),
    cache: z.number(),
  }),
  costUsd: z.number(),
  context: z
    .number()
    .nullable()
    .describe('Percent of the context window the conversation fills.'),
  plan: z.string().nullable(),
  limits: z
    .array(AgentLimit)
    .describe(
      "The plan's rate-limit windows, as percent used: Claude gives no token counts for them.",
    ),
});
export type AgentUsage = z.infer<typeof AgentUsage>;
