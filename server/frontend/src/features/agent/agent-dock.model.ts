import type {
  AgentEntry,
  AgentStatus,
} from '#backend/app/agent/agent-session.ts';
import type { TranscriptItem } from './agent.model.ts';

export const FADE_AFTER_MS = 7000;
export const FADE_OUT_MS = 600;

export type PopupTone = 'answer' | 'asks' | 'error';

export function needsYou(entry: AgentEntry): boolean {
  return (
    (entry.kind === 'question' && entry.answers === null) ||
    (entry.kind === 'permission' && entry.decision === null)
  );
}

function entryOf(item: TranscriptItem): AgentEntry | null {
  return item.kind === 'entry' ? item.entry : null;
}

export function itemNeedsYou(item: TranscriptItem): boolean {
  const entry = entryOf(item);
  return entry !== null && needsYou(entry);
}

export function popsUp(item: TranscriptItem): boolean {
  const entry = entryOf(item);
  if (entry === null) return true;
  return (
    entry.kind === 'tool' ||
    (entry.kind === 'assistant' && !entry.streaming) ||
    (entry.kind === 'note' && entry.severity === 'error')
  );
}

export function toneOf(item: TranscriptItem): PopupTone {
  const entry = entryOf(item);
  if (entry !== null && needsYou(entry)) return 'asks';
  return entry?.kind === 'note' ? 'error' : 'answer';
}

export function staysUntilDismissed(item: TranscriptItem): boolean {
  return toneOf(item) !== 'answer';
}

export function stillWorking(
  item: TranscriptItem,
  items: readonly TranscriptItem[],
  status: AgentStatus,
): boolean {
  const tools =
    item.kind === 'tools'
      ? item.tools
      : item.entry.kind === 'tool'
        ? [item.entry]
        : [];
  if (tools.length === 0) return false;
  if (tools.some(({ state }) => state === 'running')) return true;
  return status === 'working' && items.at(-1)?.id === item.id;
}

export function summaryOf(
  entries: readonly AgentEntry[],
  status: AgentStatus,
): Extract<AgentEntry, { kind: 'assistant' }> | null {
  if (status !== 'idle') return null;
  for (let at = entries.length - 1; at >= 0; at -= 1) {
    const entry = entries[at];
    if (entry === undefined || entry.kind === 'user') return null;
    if (entry.kind === 'assistant') return entry.streaming ? null : entry;
  }
  return null;
}

export function freshPopups(
  items: readonly TranscriptItem[],
  known: ReadonlySet<string>,
): TranscriptItem[] {
  return items.filter((item) => popsUp(item) && !known.has(item.id));
}
