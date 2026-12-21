import { describe, expect, it } from 'bun:test';
import type { AgentTask } from '#backend/app/agent/agent-task.ts';
import {
  announcementOf,
  lastTaskOf,
  taskToSend,
  isTextFile,
  safeFileName,
  taskPlaceholder,
  taskVerb,
  toolLabel,
} from '../src/features/agent/agent.model';

const design = { kind: 'design', change: '2026-09-17-x' } as AgentTask;
const revision = {
  kind: 'design',
  change: '2026-09-17-x',
  designDoc: '2026-11-05-y',
} as AgentTask;
const setup: AgentTask = { kind: 'setup', stack: 'dotnet' };

describe('agent model', () => {
  it('names what a task does', () => {
    expect(taskVerb(design)).toBe('New design document');
    expect(taskVerb(revision)).toBe('Revising the design document');
    expect(taskVerb(setup)).toBe('Setting up .NET scanning');
  });

  it('asks for what the message will do', () => {
    expect(taskPlaceholder(undefined)).toBe('Ask the agent…');
    expect(taskPlaceholder(design)).toBe('What should the design cover?');
    expect(taskPlaceholder(revision)).toBe('What should change in the design?');
    expect(taskPlaceholder(setup)).toBe('Anything the setup should know?');
  });

  it('reads a file as text by its type, else by its name', () => {
    expect(isTextFile({ name: 'a.md', type: '' })).toBe(true);
    expect(isTextFile({ name: 'a.bin', type: 'text/plain' })).toBe(true);
    expect(isTextFile({ name: 'a.png', type: 'image/png' })).toBe(false);
  });

  it('keeps a file name to one safe segment', () => {
    expect(safeFileName('My notes (v2).md')).toBe('My-notes-v2-.md');
    expect(safeFileName('../etc/passwd')).toBe('etc-passwd');
    expect(safeFileName('???')).toBe('file');
  });

  it('shortens an MCP tool name to the tool', () => {
    expect(toolLabel('mcp__plugin_noesis_noesis__list_changes')).toBe(
      'list_changes',
    );
    expect(toolLabel('Bash')).toBe('Bash');
  });
});

describe('what the conversation says aloud', () => {
  const at = '2026-11-05T10:00:00.000Z';
  it('says a finished reply once, and what the agent asks, but nothing while a reply arrives', () => {
    expect(
      announcementOf([
        { id: '1', at, kind: 'assistant', text: 'Read', streaming: true },
      ]),
    ).toBeNull();
    expect(
      announcementOf([
        { id: '1', at, kind: 'assistant', text: 'Done.', streaming: false },
      ]),
    ).toBe('Done.');
    expect(
      announcementOf([
        {
          id: '2',
          at,
          kind: 'permission',
          toolUseId: 't',
          tool: 'Bash',
          summary: 'ls',
          detail: 'ls',
          decision: null,
        },
      ]),
    ).toBe('The agent asks to run Bash.');
    expect(
      announcementOf([
        {
          id: '3',
          at,
          kind: 'question',
          toolUseId: 'q',
          questions: [
            {
              question: 'Which prefix?',
              header: 'Prefix',
              multiSelect: false,
              options: [],
            },
          ],
          answers: null,
        },
      ]),
    ).toBe('The agent asks: Which prefix?');
  });
});

describe('which task a message goes to', () => {
  const at = '2026-11-05T10:00:00.000Z';
  const setup = { kind: 'setup', stack: 'java' } as AgentTask;
  const sent = (task: AgentTask | null) => ({
    id: '1',
    at,
    kind: 'user' as const,
    text: 'x',
    attachments: [],
    task,
    starts: task !== null,
  });

  it('finds the task of the last message that had one', () => {
    expect(lastTaskOf([sent(setup), sent(null)])).toEqual(setup);
    expect(lastTaskOf([])).toBeNull();
  });

  it('keeps a setup going on a change until scanning is ready, then follows the page', () => {
    expect(taskToSend(design, setup, 'missing')).toEqual(setup);
    expect(taskToSend(design, setup, 'invalid')).toEqual(setup);
    expect(taskToSend(design, setup, undefined)).toEqual(setup);
    expect(taskToSend(design, setup, 'ready')).toEqual(design);
    expect(taskToSend(design, revision, 'missing')).toEqual(design);
    expect(taskToSend(undefined, null, 'missing')).toBeUndefined();
  });
});
