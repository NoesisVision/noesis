import { describe, expect, it } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { renderToStaticMarkup } from 'react-dom/server';
import type {
  AgentEntry,
  AgentSession,
} from '#backend/app/agent/agent-session.ts';
import {
  freshPopups,
  needsYou,
  stillWorking,
  summaryOf,
} from '../src/features/agent/agent-dock.model';
import { groupTools, toolsSummary } from '../src/features/agent/agent.model';
import { AgentDock } from '../src/features/agent/ui/agent-dock';
import { MantineProvider } from '../src/shared/design-system/provider';

const at = '2026-12-29T10:00:00.000Z';

const user = (id: string): AgentEntry => ({
  id,
  at,
  kind: 'user',
  text: 'What is missing?',
  attachments: [],
  task: null,
  starts: false,
});
const said = (id: string, text: string, streaming = false): AgentEntry => ({
  id,
  at,
  kind: 'assistant',
  text,
  streaming,
});
const tool = (id: string): AgentEntry => ({
  id,
  at,
  kind: 'tool',
  toolUseId: id,
  where: 'here',
  tool: 'Read',
  summary: 'design-doc.md',
  state: 'done',
});
const asks = (id: string): AgentEntry => ({
  id,
  at,
  kind: 'question',
  toolUseId: id,
  questions: [
    {
      question: 'Which case should the scenario cover?',
      header: 'Case',
      multiSelect: false,
      options: [{ label: 'Part-shipped', description: 'Some lines shipped' }],
    },
  ],
  answers: null,
});

describe('the summary', () => {
  it('is the last answer of a turn, once the agent stops', () => {
    const entries = [
      user('1'),
      said('2', 'First'),
      tool('3'),
      said('4', 'Done'),
    ];
    expect(summaryOf(entries, 'idle')?.id).toBe('4');
  });

  it('is none while the agent works, streams or has not answered', () => {
    expect(summaryOf([user('1'), said('2', 'Done')], 'working')).toBeNull();
    expect(summaryOf([user('1'), said('2', 'Do', true)], 'idle')).toBeNull();
    expect(summaryOf([said('1', 'Old'), user('2')], 'idle')).toBeNull();
  });
});

describe('tool calls in a row', () => {
  it('are one group, while a single one stays a line', () => {
    const items = groupTools([
      user('1'),
      tool('2'),
      tool('3'),
      said('4', 'Ok'),
      tool('5'),
    ]);
    expect(items.map(({ kind }) => kind)).toEqual([
      'entry',
      'tools',
      'entry',
      'entry',
    ]);
    const group = items[1];
    expect(group?.kind === 'tools' && group.tools.length).toBe(2);
    expect(group?.kind === 'tools' && toolsSummary(group.tools)).toBe('Read');
  });
});

describe('what pops up above the bar', () => {
  it('is a finished answer, an error or tool calls, not a stream', () => {
    const items = groupTools([
      said('1', 'Seen'),
      said('2', 'New'),
      said('3', 'Writing', true),
      tool('4'),
      tool('5'),
      { id: '6', at, kind: 'note', text: 'Broke', severity: 'error' } as const,
    ]);
    expect(freshPopups(items, new Set(['1'])).map(({ id }) => id)).toEqual([
      '2',
      '4',
      '6',
    ]);
  });

  it('keeps tool calls up while the agent is still on them', () => {
    const items = groupTools([user('1'), tool('2'), tool('3')]);
    const group = items[1];
    if (group === undefined) throw new Error('no group');
    expect(stillWorking(group, items, 'working')).toBe(true);
    expect(stillWorking(group, items, 'idle')).toBe(false);
  });

  it('stays while a question or permission waits for you', () => {
    expect(needsYou(asks('1'))).toBe(true);
    expect(needsYou({ ...asks('1'), answers: { q: 'a' } } as AgentEntry)).toBe(
      false,
    );
  });
});

async function dockHtml(session: AgentSession): Promise<string> {
  const client = new QueryClient();
  client.setQueryData(['agent'], session);
  const root = createRootRoute({
    component: () => <AgentDock session={session} />,
  });
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({ getParentRoute: () => root, path: '/' }),
    ]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  await router.load();
  return renderToStaticMarkup(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <RouterProvider router={router as never} />
      </QueryClientProvider>
    </MantineProvider>,
  );
}

const session = (status: AgentSession['status'], entries: AgentEntry[]) => ({
  mode: 'own' as const,
  status,
  sessionId: null,
  hint: null,
  joinCommand: null,
  settings: null,
  entries,
});

describe('the dock', () => {
  it('keeps the summary of the last turn above the bar', async () => {
    const html = await dockHtml(
      session('idle', [user('1'), said('2', 'Two scenarios are missing.')]),
    );
    expect(html).toContain('Summary');
    expect(html).toContain('aria-label="Close the summary"');
    expect(html).toContain('Two scenarios are missing.');
    expect(html).toContain('placeholder="Ask the agent…"');
    expect(html).toContain('aria-label="Move the chat to the side panel"');
  });

  it('shows a question the agent waits on, with no summary', async () => {
    const html = await dockHtml(
      session('waiting', [user('1'), said('2', 'Let me ask.'), asks('3')]),
    );
    expect(html).toContain('Which case should the scenario cover?');
    expect(html).toContain('Needs you');
    expect(html).not.toContain('Close the summary');
  });
});
