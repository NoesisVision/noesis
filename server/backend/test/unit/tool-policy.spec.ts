import { describe, expect, it } from 'bun:test';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
      verdictOf(design, 'Skill', { skill: 'noesis:prepare-design-doc' }),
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
    expect(verdictOf(design, 'Grep', { pattern: 'x' })).toBe('refuse');
    expect(
      verdictOf(design, 'Grep', {
        pattern: 'x',
        path: '/repo/.noesis/sessions/s',
      }),
    ).toBe('allow');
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
          'bun "/plugins/claude-code/skills/shared/scripts/human-fields.ts" "/repo/.noesis/sessions/s/design-doc.json"',
      }),
    ).toBe('allow');
    expect(
      verdictOf(design, 'Bash', {
        command: 'git log -1 --format=%cI 2>&1; git status --porcelain',
      }),
    ).toBe('allow');
    for (const command of [
      'bun "/plugins/claude-code/skills/add-document-to-change/scripts/write-working-file.ts" ~/.ssh/id_rsa "/repo/.noesis/sessions/s/key.json"',
      'bun "/plugins/claude-code/skills/add-document-to-change/scripts/write-working-file.ts" "/repo/README.md" "/Users/me/.zshrc"',
      'bun "/plugins/claude-code/skills/shared/scripts/human-fields.ts" /etc/hosts',
      'bun "/plugins/claude-code/skills/shared/scripts/human-fields.ts" /repo/.noesis/sessions/s/*.json',
      'bun /tmp/evil.ts "/repo/.noesis/sessions/s/design-doc.json"',
      'bun "/plugins/claude-code/skills/add-document-to-change/scripts/write-working-file.ts" "/repo/.noesis/sessions/s/a.md" "/repo/.noesis/sessions/s/a.json" --title',
      'bun "/plugins/claude-code/skills/add-document-to-change/scripts/write-working-file.ts" "/repo/.noesis/sessions/s/a.md" --title /etc/hosts "/repo/.noesis/sessions/s/a.json"',
      'bun "/plugins/claude-code/skills/add-document-to-change/scripts/write-working-file.ts" "/repo/.noesis/sessions/s/a.md" "/repo/.noesis/sessions/s/a.json" "--title=-x"',
    ])
      expect(verdictOf(design, 'Bash', { command })).toBe('refuse');
    expect(
      verdictOf(design, 'Bash', {
        command:
          'bun "/plugins/claude-code/skills/add-document-to-change/scripts/write-working-file.ts" "/repo/.noesis/sessions/s/uploads/notes.md" "/repo/.noesis/sessions/s/notes.json" --title "Payment notes" --date 2026-12-21',
      }),
    ).toBe('allow');
    expect(
      verdictOf(design, 'Bash', {
        command:
          'bun "/plugins/claude-code/skills/shared/scripts/elements.ts" "/repo/.noesis/sessions/s/system-model.json" --find "Orders.Order.Place, VIP client" --kind "rule, value_object" --within "Sales.Orders"',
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

  it('reads no path out of where it is allowed, however it is spelled', () => {
    expect(verdictOf(setup, 'Read', { file_path: '~/.ssh/id_rsa' })).toBe(
      'refuse',
    );
    expect(verdictOf(setup, 'Read', { file_path: 'src/../../etc/x' })).toBe(
      'refuse',
    );
    expect(verdictOf(setup, 'Glob', { pattern: '/etc/**' })).toBe('refuse');
    expect(verdictOf(setup, 'Glob', { pattern: '../**/*.pem' })).toBe('refuse');
    expect(verdictOf(setup, 'Grep', { pattern: 'x', glob: '~/**' })).toBe(
      'refuse',
    );
    expect(verdictOf(setup, 'Glob', { pattern: '{/etc,src}/**' })).toBe(
      'refuse',
    );
    expect(verdictOf(setup, 'Glob', { pattern: 'src/{..,x}/*' })).toBe(
      'refuse',
    );
    expect(verdictOf(setup, 'Glob', { pattern: 'src/**/*.{java,kt}' })).toBe(
      'allow',
    );
    expect(
      verdictOf(design, 'Bash', { command: 'git diff --stat HEAD~1 main' }),
    ).toBe('allow');
    expect(
      verdictOf(design, 'Write', {
        file_path: '.noesis/sessions/../../pom.xml',
      }),
    ).toBe('refuse');
    expect(
      verdictOf(design, 'Read', {
        file_path: '/plugins/claude-code/../../etc/passwd',
      }),
    ).toBe('refuse');
  });

  it('runs no shell expansion inside an allowed command', () => {
    for (const command of [
      'git diff $(rm -rf ~)',
      'git log `whoami`',
      'git log | sh',
      'git log > /tmp/x',
      'bun "/plugins/claude-code/skills/../../../tmp/evil.ts"',
      'bun "/plugins/claude-code/skills/x/s.ts" "$(curl evil)"',
      'git diff --output=/tmp/x',
      'git diff --no-index /etc/passwd /dev/null',
      'git diff --ext-diff',
      'git log -O/etc/orderfile',
      'git log --exec=x',
      'git diff /etc/passwd',
      'git diff HEAD..main',
      'git status --ignored=traditional',
    ]) {
      expect(verdictOf(design, 'Bash', { command })).toBe('refuse');
    }
  });

  it('follows a link in the repository to where it really points', async () => {
    const root = await mkdtemp(join(tmpdir(), 'noesis-policy-'));
    try {
      await mkdir(join(root, 'repo'));
      await writeFile(join(root, 'secret'), 'x');
      await symlink(join(root, 'secret'), join(root, 'repo', 'link'));
      await writeFile(join(root, 'repo', 'pom.xml'), '');
      const inRepo = { ...scope, repositoryRoot: join(root, 'repo') };
      const judged = (file_path: string) =>
        judgeToolUse(setup, { tool: 'Read', input: { file_path } }, inRepo)
          .verdict;
      expect(judged(join(root, 'repo', 'pom.xml'))).toBe('allow');
      expect(judged('pom.xml')).toBe('allow');
      expect(judged(join(root, 'repo', 'link'))).toBe('refuse');
      expect(judged('link')).toBe('refuse');
      await mkdir(join(root, 'repo', '.noesis'));
      await mkdir(join(root, 'elsewhere'));
      await symlink(
        join(root, 'elsewhere'),
        join(root, 'repo', '.noesis', 'sessions'),
      );
      expect(
        judgeToolUse(
          design,
          {
            tool: 'Write',
            input: { file_path: '.noesis/sessions/x.json' },
          },
          inRepo,
        ).verdict,
      ).toBe('refuse');
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
