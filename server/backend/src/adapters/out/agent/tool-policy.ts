import { realpathSync } from 'node:fs';
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
} from 'node:path';
import type { AgentTask } from '#backend/app/agent/agent-task';

export const NOESIS_TOOL_PREFIX = 'mcp__plugin_noesis_noesis__';

const SESSIONS_DIR = '.noesis/sessions';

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
      return patternStaysIn(use.input) &&
        path !== null &&
        (isPluginFile(path, scope) || isWorkingFile(path, scope))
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
      return patternStaysIn(use.input) &&
        isRepositoryFile(pathOf(use.input), scope)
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
  return isInside(path, scope.repositoryRoot, scope.pluginRoot);
}

function isWorkingFile(path: string | null, scope: ToolPolicyScope): boolean {
  if (path === null) return false;
  const sessions = join(scope.repositoryRoot, SESSIONS_DIR);
  return (
    realOf(sessions) === join(realOf(scope.repositoryRoot), SESSIONS_DIR) &&
    isInside(path, scope.repositoryRoot, sessions)
  );
}

function isRepositoryFile(
  path: string | null,
  scope: ToolPolicyScope,
): boolean {
  if (path === null) return true;
  return isInside(path, scope.repositoryRoot, scope.repositoryRoot);
}

function patternStaysIn(input: Record<string, unknown>): boolean {
  return ['pattern', 'glob'].every((key) => {
    const value = input[key];
    if (typeof value !== 'string') return true;
    return (
      !isAbsolute(value) &&
      !value.includes('..') &&
      !/(?:^|[{,(|])\s*[/~\\]/.test(value)
    );
  });
}

function isInside(path: string, cwd: string, folder: string): boolean {
  if (path.startsWith('~')) return false;
  const real = realOf(resolve(cwd, path));
  const within = relative(realOf(folder), real);
  return within === '' || (!within.startsWith('..') && !isAbsolute(within));
}

function realOf(path: string): string {
  const real = realPathOrNull(path);
  if (real !== null) return real;
  const parent = dirname(path);
  return parent === path ? path : join(realOf(parent), basename(path));
}

function realPathOrNull(path: string): string | null {
  try {
    return realpathSync(path);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT' || code === 'ENOTDIR') return null;
    throw error;
  }
}

const GIT_COMMAND = /^(?:rtk )?git (log|status|diff)((?: [^ ]+)*)$/;

const GIT_OPTIONS: Record<string, RegExp> = {
  log: /^(?:-\d+|-n\d+|--max-count=\d+|--oneline|--format=[%\w:-]+|--pretty=[%\w:-]+|--date=[\w-]+)$/,
  status: /^(?:--porcelain(?:=v[12])?|--short|-s|-b|--branch)$/,
  diff: /^(?:--stat|--name-only|--name-status|--numstat|--shortstat|--cached|--staged|--no-color)$/,
};

const GIT_REF = /^[A-Za-z0-9_][\w/^~.-]*$/;

function isGitRead(part: string): boolean {
  const matched = GIT_COMMAND.exec(part);
  if (matched === null) return false;
  const [, command = '', rest = ''] = matched;
  const options = GIT_OPTIONS[command];
  return rest
    .split(' ')
    .filter((arg) => arg !== '')
    .every((arg) =>
      arg.startsWith('-')
        ? options?.test(arg) === true
        : command !== 'status' && GIT_REF.test(arg) && !arg.includes('..'),
    );
}

const SHELL_EXPANSION = /[`$<>|\n\\]|\.\./;

function isAllowedCommand(
  input: Record<string, unknown>,
  scope: ToolPolicyScope,
): boolean {
  const { command } = input;
  if (typeof command !== 'string') return false;
  const trimmed = command.trim();
  return (
    (!SHELL_EXPANSION.test(trimmed) && isPluginScript(trimmed, scope)) ||
    trimmed
      .split(/\s*(?:;|&&|\|\|)\s*/)
      .map((part) => part.replace(/\s*2>&1$/, ''))
      .every((part) => !SHELL_EXPANSION.test(part) && isGitRead(part))
  );
}

const SCRIPT_OPTIONS = new Set([
  '--title',
  '--date',
  '--find',
  '--kind',
  '--within',
]);

const OPTION_VALUE = /^[\w ,.:'()][\w ,.:'()-]*$/;

function isPluginScript(command: string, scope: ToolPolicyScope): boolean {
  const words = shellWords(command);
  if (words === null) return false;
  const [runner, script, ...args] = words[0] === 'rtk' ? words.slice(1) : words;
  if (
    runner !== 'bun' ||
    script === undefined ||
    !script.endsWith('.ts') ||
    !isInside(script, scope.repositoryRoot, join(scope.pluginRoot, 'skills'))
  )
    return false;
  for (let at = 0; at < args.length; at += 1) {
    const arg = args[at] ?? '';
    const [name = '', ...inline] = arg.split('=');
    if (!SCRIPT_OPTIONS.has(name)) {
      if (!isWorkingFile(arg, scope)) return false;
      continue;
    }
    const value = inline.length > 0 ? inline.join('=') : args[(at += 1)];
    if (value === undefined || !OPTION_VALUE.test(value)) return false;
  }
  return true;
}

const UNQUOTED_SPECIAL = /[;&(){}[\]*?~!#]/;

function shellWords(command: string): string[] | null {
  const words: string[] = [];
  let word: string | null = null;
  let quote: string | null = null;
  for (const char of command) {
    if (quote !== null) {
      if (char === quote) quote = null;
      else word += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      word ??= '';
    } else if (/\s/.test(char)) {
      if (word !== null) words.push(word);
      word = null;
    } else if (UNQUOTED_SPECIAL.test(char)) {
      return null;
    } else {
      word = (word ?? '') + char;
    }
  }
  if (quote !== null) return null;
  if (word !== null) words.push(word);
  return words;
}
