import {
  type AgentEffort,
  type AgentModel,
  type AgentPermissionMode,
  type AgentSettings,
  type AgentUsage,
  DEFAULT_MODEL,
} from '#backend/app/agent/agent-settings.ts';

interface Choice<V> {
  value: V;
  label: string;
  description: string;
}

export const PERMISSION_MODES: readonly Choice<AgentPermissionMode>[] = [
  {
    value: 'auto',
    label: 'Auto',
    description: 'Claude decides what needs your OK',
  },
  {
    value: 'default',
    label: 'Ask',
    description: 'Asks before edits and commands',
  },
  {
    value: 'acceptEdits',
    label: 'Accept edits',
    description: 'Edits files without asking',
  },
  {
    value: 'plan',
    label: 'Plan',
    description: 'Reads and plans, changes nothing',
  },
];

const EFFORT_CHOICES: readonly Choice<AgentEffort>[] = [
  { value: 'low', label: 'Low', description: 'Quick answers, less thinking' },
  { value: 'medium', label: 'Medium', description: 'Balanced' },
  { value: 'high', label: 'High', description: 'Thinks longer' },
  { value: 'xhigh', label: 'Extra high', description: 'For hard problems' },
  {
    value: 'max',
    label: 'Max',
    description: 'Longest thinking, uses limits fastest',
  },
];

export const MODEL_DEFAULT_EFFORT: Choice<null> = {
  value: null,
  label: 'Default',
  description: "The model's own effort",
};

function modelOf(settings: AgentSettings): AgentModel | undefined {
  return settings.models.find(({ value }) => value === settings.model);
}

/** The model's name for the picker: Claude Code's "Default (recommended)" is just Default there. */
export function modelLabel(settings: AgentSettings): string {
  const model = modelOf(settings);
  if (model === undefined) return 'Default model';
  return model.value === DEFAULT_MODEL ? 'Default' : model.label;
}

export function planLabel(plan: string): string {
  return `${plan.charAt(0).toUpperCase()}${plan.slice(1)} plan`;
}

/** The efforts the current model takes; all of them until the models are known. */
export function effortsOf(settings: AgentSettings): Choice<AgentEffort>[] {
  const model = modelOf(settings);
  if (settings.models.length === 0 || model === undefined)
    return [...EFFORT_CHOICES];
  return EFFORT_CHOICES.filter(({ value }) => model.efforts.includes(value));
}

export function effortLabel(effort: AgentEffort | null): string {
  return (
    EFFORT_CHOICES.find(({ value }) => value === effort)?.label ??
    MODEL_DEFAULT_EFFORT.label
  );
}

export function permissionLabel(mode: AgentPermissionMode): string {
  return PERMISSION_MODES.find(({ value }) => value === mode)?.label ?? mode;
}

export function totalTokens(usage: AgentUsage): number {
  const { input, output, cache } = usage.tokens;
  return input + output + cache;
}

export function tokenCount(tokens: number): string {
  if (tokens < 1000) return String(tokens);
  if (tokens < 1_000_000) return `${trim(tokens / 1000)}k`;
  return `${trim(tokens / 1_000_000)}M`;
}

function trim(value: number): string {
  return value < 100 ? value.toFixed(1).replace(/\.0$/, '') : value.toFixed(0);
}

export function limitColor(used: number): 'blue' | 'orange' | 'red' {
  if (used >= 90) return 'red';
  if (used >= 70) return 'orange';
  return 'blue';
}

/** "resets 14:20" within a day, "resets Fri" further out. */
export function resetLabel(resetsAt: string | null, now: Date): string | null {
  if (resetsAt === null) return null;
  const at = new Date(resetsAt);
  if (Number.isNaN(at.getTime())) return null;
  const soon = at.getTime() - now.getTime() < 24 * 60 * 60 * 1000;
  const when = soon
    ? at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : at.toLocaleDateString(undefined, { weekday: 'short' });
  return `resets ${when}`;
}
