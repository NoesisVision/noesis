import { describe, expect, it } from 'bun:test';
import { judgeToolUse } from '#backend/adapters/out/agent/tool-policy';
import type { AgentTask } from '#backend/app/agent/agent-task';

const scope = {
  pluginRoot: '/plugins/claude-code',
  repositoryRoot: '/repo',
  asksFirst: ['delete_change'],
};
const design = { kind: 'design', change: '2026-09-17-x' } as AgentTask;
const setup: AgentTask = { kind: 'setup', stack: 'java' };

const verdictOf = (task: AgentTask | null, tool: string, input = {}) =>
  judgeToolUse(task, { tool, input }, scope).verdict;

describe('judgeToolUse', () => {
  it('lets Noesis tools, questions and the tool search through wherever the page is', () => {
    for (const task of [design, setup, null]) {
      expect(
        verdictOf(task, 'mcp__plugin_noesis_noesis__get_newest_system_model'),
      ).toBe('allow');
      expect(verdictOf(task, 'AskUserQuestion', { questions: [] })).toBe(
        'allow',
      );
      expect(verdictOf(task, 'ToolSearch', { query: 'x' })).toBe('allow');
    }
  });

  it('asks the person before a change is deleted, whatever the task', () => {
    for (const task of [design, setup, null]) {
      expect(
        verdictOf(task, 'mcp__plugin_noesis_noesis__delete_change', {
          change: '2026-09-17-x',
        }),
      ).toBe('ask');
    }
  });

  it('lets only the plugin’s own skills run', () => {
    expect(
      verdictOf(design, 'Skill', { skill: 'noesis:create-design-doc' }),
    ).toBe('allow');
    expect(verdictOf(design, 'Skill', { skill: 'archify' })).toBe('refuse');
  });

  it('on a design lets the plugin’s files and the working files be read, and nothing else', () => {
    expect(
      verdictOf(design, 'Read', {
        file_path: '/plugins/claude-code/contracts/design-document.schema.json',
      }),
    ).toBe('allow');
    expect(
      verdictOf(design, 'Read', {
        file_path: '/repo/.noesis/sessions/s/design-doc.json',
      }),
    ).toBe('allow');
    expect(
      verdictOf(design, 'Read', { file_path: '/repo/src/Order.java' }),
    ).toBe('refuse');
    expect(verdictOf(design, 'Grep', { pattern: 'x' })).toBe('allow');
    expect(verdictOf(design, 'Grep', { pattern: 'x', path: '/repo/src' })).toBe(
      'refuse',
    );
  });

  it('on a design lets only the working files be written', () => {
    expect(
      verdictOf(design, 'Write', {
        file_path: '/repo/.noesis/sessions/s/x.json',
      }),
    ).toBe('allow');
    expect(verdictOf(design, 'Write', { file_path: '/repo/pom.xml' })).toBe(
      'refuse',
    );
  });

  it('on a design runs the plugin’s scripts and reads the repository’s history, nothing else', () => {
    expect(
      verdictOf(design, 'Bash', {
        command:
          'bun "/plugins/claude-code/skills/update-design-doc/scripts/human-fields.ts" "/repo/.noesis/sessions/s/design-doc.json"',
      }),
    ).toBe('allow');
    expect(
      verdictOf(design, 'Bash', {
        command: 'git log -1 --format=%cI 2>&1; git status --porcelain',
      }),
    ).toBe('allow');
    expect(verdictOf(design, 'Bash', { command: 'git log -1; rm -rf /' })).toBe(
      'refuse',
    );
    expect(verdictOf(design, 'Bash', { command: 'mvn -q verify' })).toBe(
      'refuse',
    );
  });

  it('while setting up scanning reads the repository and asks before each change to it or the machine', () => {
    expect(verdictOf(setup, 'Read', { file_path: '/repo/pom.xml' })).toBe(
      'allow',
    );
    expect(verdictOf(setup, 'Glob', { pattern: '**/*.csproj' })).toBe('allow');
    expect(verdictOf(setup, 'Read', { file_path: '/etc/passwd' })).toBe(
      'refuse',
    );
    expect(verdictOf(setup, 'Read', { file_path: '/repo/../secrets' })).toBe(
      'refuse',
    );
    expect(verdictOf(setup, 'Edit', { file_path: '/repo/pom.xml' })).toBe(
      'ask',
    );
    expect(
      verdictOf(setup, 'Write', { file_path: '/repo/.noesis/settings.json' }),
    ).toBe('ask');
    expect(verdictOf(setup, 'Bash', { command: './mvnw -q verify' })).toBe(
      'ask',
    );
    expect(
      verdictOf(setup, 'Bash', { command: 'git status --porcelain' }),
    ).toBe('allow');
  });

  it('while setting up scanning looks a release up in the package registries only', () => {
    expect(
      verdictOf(setup, 'WebFetch', {
        url: 'https://repo1.maven.org/maven2/vision/noesis/noesis-annotations/maven-metadata.xml',
      }),
    ).toBe('allow');
    expect(verdictOf(setup, 'WebFetch', { url: 'https://example.com/x' })).toBe(
      'refuse',
    );
    expect(
      verdictOf(design, 'WebFetch', {
        url: 'https://repo1.maven.org/maven2/x',
      }),
    ).toBe('refuse');
  });

  it('refuses what no task asked for', () => {
    expect(verdictOf(null, 'WebFetch', { url: 'https://x' })).toBe('refuse');
    expect(verdictOf(null, 'Edit', { file_path: '/repo/pom.xml' })).toBe(
      'refuse',
    );
    expect(verdictOf(design, 'TodoWrite', { todos: [] })).toBe('allow');
  });
});
