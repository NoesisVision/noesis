import { describe, expect, it } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import type {
  AgentSettings,
  AgentUsage,
} from '#backend/app/agent/agent-settings.ts';
import {
  effortsOf,
  limitColor,
  modelLabel,
  resetLabel,
  tokenCount,
} from '../src/features/agent/agent-settings.model';
import { AgentSettingsPickers } from '../src/features/agent/ui/agent-settings-pickers';
import { AgentUsageMeter } from '../src/features/agent/ui/agent-usage-meter';
import { MantineProvider } from '../src/shared/design-system/provider';

const settings: AgentSettings = {
  model: 'opus',
  effort: null,
  permission: 'auto',
  models: [
    {
      value: 'opus',
      label: 'Opus 5.5',
      description: 'Most capable',
      efforts: ['low', 'high', 'max'],
    },
    {
      value: 'haiku',
      label: 'Haiku 5.5',
      description: 'Quickest',
      efforts: [],
    },
  ],
};

const usage: AgentUsage = {
  tokens: { input: 12_400, output: 9100, cache: 162_500 },
  costUsd: 0.42,
  context: 38,
  plan: 'max',
  limits: [{ name: '5-hour window', used: 34, resetsAt: null }],
};

const htmlOf = (node: React.ReactNode) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>{node}</MantineProvider>
    </QueryClientProvider>,
  );

describe('agent settings words', () => {
  it('offer only the efforts the model takes, and none for a model without', () => {
    expect(effortsOf(settings).map(({ value }) => value)).toEqual([
      'low',
      'high',
      'max',
    ]);
    expect(effortsOf({ ...settings, model: 'haiku' })).toEqual([]);
    expect(modelLabel({ ...settings, model: 'gone' })).toBe('Default model');
  });

  it('count tokens short and colour a limit as it fills', () => {
    expect([
      tokenCount(950),
      tokenCount(184_000),
      tokenCount(1_250_000),
    ]).toEqual(['950', '184k', '1.3M']);
    expect([limitColor(34), limitColor(70), limitColor(95)]).toEqual([
      'blue',
      'orange',
      'red',
    ]);
  });

  it('say when a window resets', () => {
    const now = new Date('2026-12-29T10:00:00Z');
    expect(resetLabel(null, now)).toBeNull();
    expect(resetLabel('2027-01-02T10:00:00Z', now)).toMatch(/^resets \S+$/);
  });
});

describe('the side panel settings', () => {
  it('name each picker with what it holds, auto by default', () => {
    const html = htmlOf(
      <AgentSettingsPickers settings={settings} disabled={false} />,
    );
    expect(html).toContain('aria-label="Permission mode: Auto"');
    expect(html).toContain('aria-label="Model: Opus 5.5"');
    expect(html).toContain('aria-label="Effort: Default"');
  });

  it('leave effort out for a model that has none', () => {
    const html = htmlOf(
      <AgentSettingsPickers
        settings={{ ...settings, model: 'haiku' }}
        disabled={false}
      />,
    );
    expect(html).not.toContain('Effort:');
  });

  it("show the conversation's tokens and the nearest limit in words", () => {
    const html = htmlOf(<AgentUsageMeter usage={usage} />);
    expect(html).toContain(
      'aria-label="Usage: 184k tokens in this conversation, 34% of the 5-hour window used"',
    );
    expect(html).toContain('34%');
  });
});
