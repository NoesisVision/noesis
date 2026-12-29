import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AgentSession } from '#backend/app/agent/agent-session.ts';
import { AgentTranscript } from '../src/features/agent/ui/agent-conversation';
import { MantineProvider } from '../src/shared/design-system/provider';

const session = (more: Partial<AgentSession>): AgentSession => ({
  mode: 'own',
  status: 'idle',
  sessionId: null,
  hint: null,
  joinCommand: null,
  settings: null,
  entries: [],
  ...more,
});

const htmlOf = (shown: AgentSession) =>
  renderToStaticMarkup(
    <MantineProvider>
      <AgentTranscript session={shown} />
    </MantineProvider>,
  );

describe('the agent panel says whose session it speaks to', () => {
  it('while it looks for the terminal’s session', () => {
    expect(htmlOf(session({ mode: 'joining' }))).toContain(
      'Looking for the Claude Code session in your terminal',
    );
  });

  it('once it has joined the terminal’s session', () => {
    const html = htmlOf(session({ mode: 'joined' }));
    expect(html).toContain('Joined the Claude Code session in your terminal.');
    expect(html).toContain('Your words go to the Claude Code session');
  });

  it('with the command to copy, when the terminal did not answer', () => {
    const html = htmlOf(
      session({
        joinCommand:
          'claude --dangerously-load-development-channels plugin:noesis@noesis',
      }),
    );
    expect(html).toContain('did not answer');
    expect(html).toContain('plugin:noesis@noesis');
    expect(html).toContain('aria-label="Copy the command"');
  });

  it('with no note in a session of its own from the start', () => {
    const html = htmlOf(session({}));
    expect(html).not.toContain('did not answer');
    expect(html).not.toContain('terminal');
  });
});
