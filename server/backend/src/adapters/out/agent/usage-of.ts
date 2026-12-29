import type { SDKControlGetUsageResponse } from '@anthropic-ai/claude-agent-sdk';
import type { AgentLimit, AgentUsage } from '#backend/app/agent/agent-settings';

interface Window {
  utilization: number | null;
  utilization_precise?: number | null;
  resets_at: string | null;
}

/** What the page shows of Claude Code's /usage: this session's tokens, and the plan's windows as percent used. */
export function usageOf(
  usage: SDKControlGetUsageResponse,
  context: number | null,
): AgentUsage {
  const models = Object.values(usage.session.model_usage);
  const sum = (pick: (model: (typeof models)[number]) => number) =>
    models.reduce((total, model) => total + pick(model), 0);
  return {
    tokens: {
      input: sum((model) => model.inputTokens),
      output: sum((model) => model.outputTokens),
      cache: sum(
        (model) => model.cacheReadInputTokens + model.cacheCreationInputTokens,
      ),
    },
    costUsd: usage.session.total_cost_usd,
    context,
    plan: usage.subscription_type,
    limits: limitsOf(usage.rate_limits),
  };
}

function limitsOf(
  limits: SDKControlGetUsageResponse['rate_limits'],
): AgentLimit[] {
  if (limits === null) return [];
  const windows: [string, Window | null | undefined][] = [
    ['5-hour window', limits.five_hour],
    ['Week · all models', limits.seven_day],
    ...(limits.model_scoped ?? []).map((scoped): [string, Window] => [
      `Week · ${scoped.display_name}`,
      scoped,
    ]),
  ];
  return windows.flatMap(([name, window]) => {
    const used = window?.utilization_precise ?? window?.utilization ?? null;
    if (window === null || window === undefined || used === null) return [];
    return [
      {
        name,
        used: Math.min(100, Math.max(0, used)),
        resetsAt: window.resets_at,
      },
    ];
  });
}
