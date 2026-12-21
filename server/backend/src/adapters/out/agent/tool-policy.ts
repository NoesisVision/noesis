import type { AgentTask } from '#backend/app/agent/agent-task';

export const NOESIS_TOOL_PREFIX = 'mcp__plugin_noesis_noesis__';

const SESSIONS_DIR = '.noesis/sessions/';

export type ToolVerdict =
  | { verdict: 'allow' }
  | { verdict: 'ask'; reason: string }
  | { verdict: 'refuse'; reason: string };

export interface ToolUse {
  tool: string;
  input: Record<string, unknown>;
}

export interface ToolPolicyScope {
  pluginRoot: string;
  repositoryRoot: string;
  asksFirst: readonly string[];
}

const ALLOW = { verdict: 'allow' } as const;

const WORK_REASON =
  "The agent works through Noesis: its tools, the plugin's own skills, contracts and scripts, and the working files under .noesis/sessions/. Nothing else is read or run.";

const SETUP_REASON =
  'Setting up scanning changes the build or this machine: the person decides on each step.';

const DESTRUCTIVE_REASON = 'This removes what cannot be brought back.';

const PACKAGE_REGISTRIES =
  /^https:\/\/(?:repo1\.maven\.org|repo\.maven\.apache\.org|search\.maven\.org|api\.nuget\.org|www\.nuget\.org)\//;

export function judgeToolUse(
  task: AgentTask | null,
  use: ToolUse,
  scope: ToolPolicyScope,
): ToolVerdict {
  if (
    scope.asksFirst.some((tool) => use.tool === `${NOESIS_TOOL_PREFIX}${tool}`)
  )
    return ask(DESTRUCTIVE_REASON);
  if (use.tool.startsWith(NOESIS_TOOL_PREFIX)) return ALLOW;
  if (use.tool === 'AskUserQuestion' || use.tool === 'ToolSearch') return ALLOW;
  if (use.tool === 'Skill') return judgeSkill(use.input);
  const verdict = judgeWorkUse(use, scope);
  if (verdict.verdict !== 'refuse' || task?.kind !== 'setup') return verdict;
  return judgeSetupUse(use, scope);
}

function judgeSkill(input: Record<string, unknown>): ToolVerdict {
  const { skill } = input;
  return typeof skill === 'string' && skill.startsWith('noesis:')
    ? ALLOW
    : refuse("Only Noesis's own skills are used here.");
}

function judgeWorkUse(use: ToolUse, scope: ToolPolicyScope): ToolVerdict {
  switch (use.tool) {
    case 'Agent':
    case 'TodoWrite':
      return ALLOW;
    case 'Read':
    case 'Glob':
    case 'Grep': {
      const path = pathOf(use.input);
      return path === null ||
        isPluginFile(path, scope) ||
        isWorkingFile(path, scope)
        ? ALLOW
        : refuse(WORK_REASON);
    }
    case 'Write':
    case 'Edit':
      return isWorkingFile(pathOf(use.input), scope)
        ? ALLOW
        : refuse(WORK_REASON);
    case 'Bash':
      return isAllowedCommand(use.input, scope) ? ALLOW : refuse(WORK_REASON);
    default:
      return refuse(WORK_REASON);
  }
}

function judgeSetupUse(use: ToolUse, scope: ToolPolicyScope): ToolVerdict {
  switch (use.tool) {
    case 'Read':
    case 'Glob':
    case 'Grep':
      return isRepositoryFile(pathOf(use.input), scope)
        ? ALLOW
        : refuse(WORK_REASON);
    case 'WebFetch':
      return typeof use.input.url === 'string' &&
        PACKAGE_REGISTRIES.test(use.input.url)
        ? ALLOW
        : refuse(WORK_REASON);
    case 'Write':
    case 'Edit':
    case 'Bash':
      return ask(SETUP_REASON);
    default:
      return refuse(WORK_REASON);
  }
}

function ask(reason: string): ToolVerdict {
  return { verdict: 'ask', reason };
}

function refuse(reason: string): ToolVerdict {
  return { verdict: 'refuse', reason };
}

function pathOf(input: Record<string, unknown>): string | null {
  for (const key of ['file_path', 'path']) {
    const value = input[key];
    if (typeof value === 'string' && value !== '') return value;
  }
  return null;
}

function isPluginFile(path: string, scope: ToolPolicyScope): boolean {
  return path.startsWith(`${scope.pluginRoot}/`);
}

function isWorkingFile(path: string | null, scope: ToolPolicyScope): boolean {
  if (path === null) return false;
  const absolute = `${scope.repositoryRoot}/${SESSIONS_DIR}`;
  return path.startsWith(absolute) || path.startsWith(SESSIONS_DIR);
}

function isRepositoryFile(
  path: string | null,
  scope: ToolPolicyScope,
): boolean {
  if (path === null) return true;
  if (path.split('/').includes('..')) return false;
  return !path.startsWith('/') || path.startsWith(`${scope.repositoryRoot}/`);
}

const GIT_READ = /^(?:rtk )?git (?:log|status|diff)\b/;

function isAllowedCommand(
  input: Record<string, unknown>,
  scope: ToolPolicyScope,
): boolean {
  const { command } = input;
  if (typeof command !== 'string') return false;
  const trimmed = command.trim();
  const script = new RegExp(
    `^(?:rtk )?bun "?${escape(scope.pluginRoot)}/skills/[^;&|]*$`,
  );
  return (
    script.test(trimmed) ||
    trimmed
      .split(/\s*(?:;|&&|\|\|)\s*/)
      .every((part) => GIT_READ.test(part.replace(/\s*2>&1$/, '')))
  );
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
