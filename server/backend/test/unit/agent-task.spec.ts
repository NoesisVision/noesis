import { describe, expect, it } from 'bun:test';
import {
  type AgentTask,
  invocationOf,
  promptOf,
  startsTask,
} from '#backend/app/agent/agent-task';

const design = {
  kind: 'design',
  change: '2026-09-17-weather',
} as AgentTask;
const revision = {
  kind: 'design',
  change: '2026-09-17-weather',
  designDoc: '2026-11-05-sketch',
} as AgentTask;
const javaSetup: AgentTask = { kind: 'setup', stack: 'java' };
const dotnetSetup: AgentTask = { kind: 'setup', stack: 'dotnet' };

describe('agent task', () => {
  it('invokes the plugin skill the page is about', () => {
    expect(invocationOf(design)).toBe(
      '/noesis:create-design-doc 2026-09-17-weather 1',
    );
    expect(invocationOf(revision)).toBe(
      '/noesis:update-design-doc 2026-09-17-weather 2026-11-05-sketch',
    );
    expect(invocationOf(javaSetup)).toBe('/noesis:setup-java-scanner');
    expect(invocationOf(dotnetSetup)).toBe('/noesis:setup-dotnet-scanner');
  });

  it('starts the skill on a new place, and not on a follow-up in the same one', () => {
    expect(startsTask(design, null)).toBe(true);
    expect(startsTask(design, design)).toBe(false);
    expect(startsTask(revision, design)).toBe(true);
    expect(startsTask(javaSetup, design)).toBe(true);
    expect(startsTask(javaSetup, javaSetup)).toBe(false);
    expect(startsTask(dotnetSetup, javaSetup)).toBe(true);
    expect(startsTask(design, javaSetup)).toBe(true);
    expect(startsTask(undefined, design)).toBe(false);
  });

  it('writes the invocation first, then the words, then the files', () => {
    expect(
      promptOf(
        'Keep it small.',
        [{ name: 'a.md', path: '/s/a.md' }],
        design,
        true,
      ),
    ).toBe(
      '/noesis:create-design-doc 2026-09-17-weather 1\nKeep it small.\n\nAttached files (read them by path):\n- a.md: /s/a.md',
    );
    expect(promptOf('And then?', [], design, false)).toBe('And then?');
  });
});
