import { describe, expect, it } from 'bun:test';
import type { SDKControlGetUsageResponse } from '@anthropic-ai/claude-agent-sdk';
import { usageOf } from '#backend/adapters/out/agent/usage-of';
import {
  type AgentSettings,
  INITIAL_SETTINGS,
  settingsAfter,
} from '#backend/app/agent/agent-settings';

const settings: AgentSettings = {
  ...INITIAL_SETTINGS,
  model: 'opus',
  effort: 'max',
  models: [
    {
      value: 'opus',
      label: 'Opus',
      description: '',
      efforts: ['low', 'high', 'max'],
    },
    { value: 'haiku', label: 'Haiku', description: '', efforts: [] },
  ],
};

describe('agent settings', () => {
  it('start in auto mode on the default model', () => {
    expect(INITIAL_SETTINGS).toMatchObject({
      model: 'default',
      effort: null,
      permission: 'auto',
    });
  });

  it("drop an effort the new model has not got back to the model's own", () => {
    expect(settingsAfter(settings, { model: 'haiku' })).toMatchObject({
      model: 'haiku',
      effort: null,
    });
    expect(settingsAfter(settings, { effort: 'low' }).effort).toBe('low');
  });
});

describe('agent usage', () => {
  it("adds up the session's tokens and keeps the plan windows as percent used", () => {
    const tokens = {
      inputTokens: 100,
      outputTokens: 50,
      cacheReadInputTokens: 1000,
      cacheCreationInputTokens: 200,
      webSearchRequests: 0,
      costUSD: 0,
      contextWindow: 0,
    };
    const usage = usageOf(
      {
        session: {
          total_cost_usd: 0.42,
          total_api_duration_ms: 0,
          total_duration_ms: 0,
          total_lines_added: 0,
          total_lines_removed: 0,
          model_usage: { opus: tokens, haiku: tokens },
        },
        subscription_type: 'max',
        rate_limits_available: true,
        rate_limits: {
          five_hour: { utilization: 34, resets_at: '2026-12-29T14:20:00Z' },
          seven_day: { utilization: null, resets_at: null },
          model_scoped: [
            {
              display_name: 'Opus',
              utilization: 12,
              utilization_precise: 12.4,
              resets_at: null,
            },
          ],
        },
        behaviors: null,
      } as unknown as SDKControlGetUsageResponse,
      38,
    );
    expect(usage).toEqual({
      tokens: { input: 200, output: 100, cache: 2400 },
      costUsd: 0.42,
      context: 38,
      plan: 'max',
      limits: [
        { name: '5-hour window', used: 34, resetsAt: '2026-12-29T14:20:00Z' },
        { name: 'Week · Opus', used: 12.4, resetsAt: null },
      ],
    });
  });
});
