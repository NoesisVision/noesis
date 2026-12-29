import { IconSparkles } from '@tabler/icons-react';
import type {
  AgentEntry,
  AgentStatus,
  PermissionDecision,
} from '#backend/app/agent/agent-session.ts';
import type { AgentTask } from '#backend/app/agent/agent-task.ts';
import type {
  ScannerStack,
  ScanningState,
} from '#backend/app/scanners/scanner-setup.ts';

export const AgentIcon = IconSparkles;

export const AGENT_STATUS_META: Record<
  AgentStatus,
  { label: string; color: string; busy: boolean }
> = {
  starting: { label: 'Starting', color: 'gray', busy: true },
  idle: { label: 'Ready', color: 'teal', busy: false },
  working: { label: 'Working', color: 'brand', busy: true },
  waiting: { label: 'Needs you', color: 'orange', busy: false },
  stopped: { label: 'Ended', color: 'gray', busy: false },
  failed: { label: 'Unavailable', color: 'red', busy: false },
};

export const STACK_NAMES = { java: 'Java', dotnet: '.NET' } as const;

export function taskVerb(task: AgentTask): string {
  if (task.kind === 'setup')
    return `Setting up ${STACK_NAMES[task.stack]} scanning`;
  if (task.kind === 'views') return 'Making views';
  return task.designDoc === undefined
    ? 'New design document'
    : 'Revising the design document';
}

export function taskPlaceholder(task: AgentTask | undefined): string {
  if (task === undefined) return 'Ask the agent…';
  if (task.kind === 'setup') return 'Anything the setup should know?';
  if (task.kind === 'views') return 'What should a view show?';
  return task.designDoc === undefined
    ? 'What should the design cover?'
    : 'What should change in the design?';
}

export const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024;

const TEXT_EXTENSIONS =
  /\.(md|markdown|txt|json|ya?ml|csv|xml|html?|puml|mmd|c4)$/i;

export function isTextFile(file: { name: string; type: string }): boolean {
  return (
    file.type.startsWith('text/') ||
    file.type === 'application/json' ||
    TEXT_EXTENSIONS.test(file.name)
  );
}

export function safeFileName(name: string): string {
  const cleaned = name.replace(/[^\w.-]+/g, '-').replace(/^[^A-Za-z0-9]+/, '');
  return cleaned === '' ? 'file' : cleaned.slice(0, 200);
}

export function toolLabel(tool: string): string {
  return tool.split('__').at(-1) ?? tool;
}

export const DECISION_WORDS: Record<PermissionDecision, string> = {
  allow: 'allowed once',
  allowAlways: 'allowed for this session',
  deny: 'refused',
};

export function announcementOf(entries: readonly AgentEntry[]): string | null {
  const last = entries.at(-1);
  if (last === undefined) return null;
  if (last.kind === 'assistant') return last.streaming ? null : last.text;
  if (last.kind === 'permission' && last.decision === null)
    return `The agent asks to run ${toolLabel(last.tool)}.`;
  if (last.kind === 'question' && last.answers === null)
    return `The agent asks: ${last.questions.map((q) => q.question).join(' ')}`;
  return null;
}

export function lastTaskOf(entries: readonly AgentEntry[]): AgentTask | null {
  for (let at = entries.length - 1; at >= 0; at -= 1) {
    const entry = entries[at];
    if (entry?.kind === 'user' && entry.task !== null) return entry.task;
  }
  return null;
}

export function taskToSend(
  onPage: AgentTask | undefined,
  last: AgentTask | null,
  scanning: ScanningState | undefined,
): AgentTask | undefined {
  if (last?.kind === 'setup' && scanning !== 'ready') return last;
  return onPage;
}

export function stacksToOffer(found: ScannerStack | null): ScannerStack[] {
  const stacks: ScannerStack[] = ['java', 'dotnet'];
  return found === null
    ? stacks
    : [found, ...stacks.filter((stack) => stack !== found)];
}

export type ToolEntry = Extract<AgentEntry, { kind: 'tool' }>;

export type TranscriptItem =
  | { kind: 'entry'; id: string; entry: AgentEntry }
  | { kind: 'tools'; id: string; tools: ToolEntry[] };

export function groupTools(entries: readonly AgentEntry[]): TranscriptItem[] {
  const items: TranscriptItem[] = [];
  let run: ToolEntry[] = [];
  const flush = () => {
    const [first] = run;
    if (first === undefined) return;
    items.push(
      run.length === 1
        ? { kind: 'entry', id: first.id, entry: first }
        : { kind: 'tools', id: first.id, tools: run },
    );
    run = [];
  };
  for (const entry of entries) {
    if (entry.kind === 'tool') {
      run.push(entry);
      continue;
    }
    flush();
    items.push({ kind: 'entry', id: entry.id, entry });
  }
  flush();
  return items;
}

export function toolsSummary(tools: readonly ToolEntry[]): string {
  const names = [...new Set(tools.map(({ tool }) => toolLabel(tool)))];
  return names.join(', ');
}
