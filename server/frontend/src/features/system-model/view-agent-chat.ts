import { createStore } from '#/shared/store.ts';
import type { ViewAgentFailure } from '#backend/app/views/view-agent.ts';

export interface ChatCard {
  view: string;
  name: string;
  does: 'created' | 'added' | 'removed';
  elements: number;
  named: readonly string[];
}

export interface ChatMessage {
  id: number;
  from: 'user' | 'agent';
  text: string;
  cards: readonly ChatCard[];
  undoes: 'last' | 'done' | null;
  asksMany: number | null;
  failure: ViewAgentFailure['reason'] | null;
}

export interface ViewAgentChat {
  open: boolean;
  draft: string;
  messages: readonly ChatMessage[];
}

export const viewAgentChat = createStore<ViewAgentChat>({
  open: false,
  draft: '',
  messages: [],
});

export const updateChat = (change: Partial<ViewAgentChat>) =>
  viewAgentChat.set({ ...viewAgentChat.get(), ...change });

const REMEMBERED = 20;

export const earlierOf = (messages: readonly ChatMessage[]) =>
  messages
    .filter(({ text }) => text !== '')
    .slice(-REMEMBERED)
    .map(({ from, text }) => ({ from, text }));

const WORKING: Record<string, string> = {
  search_elements: 'Searching the model…',
  get_relations: 'Following the relations…',
  list_views: 'Looking at the views…',
  get_view: 'Looking at the view…',
  create_view: 'Making the view…',
  add_to_view: 'Adding to the view…',
  remove_from_view: 'Taking them out…',
  rename_view: 'Renaming…',
  delete_view: 'Deleting…',
  open_view: 'Opening…',
};

export const workingWordsOf = (tool: string | null) =>
  (tool === null ? undefined : WORKING[tool]) ?? 'Thinking…';

export const FAILURES: Record<ViewAgentFailure['reason'], string> = {
  no_system_model: 'There is no system model yet. Scan the code first.',
  claude_not_found:
    'Claude Code is not installed here, or its claude command is not on the PATH. Install it, then ask again.',
  not_signed_in:
    'Claude Code is not signed in. Run claude in a terminal, sign in, then ask again.',
  rate_limited:
    'Claude Code has reached its usage limit. Ask again when it resets.',
  stopped_working:
    'Claude Code stopped before it finished. What it already did is kept. Ask again to go on.',
};
