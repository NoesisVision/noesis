import { expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { AgentPanel } from '../src/features/system-model/ui/views/agent-panel';
import type { ChatMessage } from '../src/features/system-model/view-agent-chat';
import { MantineProvider } from '../src/shared/design-system/provider';

const said = (asksMany: number | null, id = 1): ChatMessage => ({
  id,
  from: 'agent',
  text: 'That would be 812 elements. Confirm it with the button below.',
  cards: [],
  undoes: null,
  asksMany,
  failure: null,
});

const htmlOf = (messages: ChatMessage[], working: string | null = null) =>
  renderToStaticMarkup(
    <MantineProvider>
      <AgentPanel
        isOpen
        messages={messages}
        working={working}
        about="Main"
        draft=""
        onDraft={() => {}}
        onSend={() => {}}
        onStop={() => {}}
        onUndo={() => {}}
        onConfirmMany={() => {}}
        onOpenView={() => {}}
        exists={() => false}
        onClose={() => {}}
      />
    </MantineProvider>,
  );

it('lets the user confirm a view of very many elements, under the answer that asks', () => {
  expect(htmlOf([said(812)])).toContain('Add 812 anyway');
});

it('offers it no more once the chat has gone on, or while the agent works', () => {
  expect(htmlOf([said(812), { ...said(null, 2), from: 'user' }])).not.toContain(
    'anyway',
  );
  expect(htmlOf([said(812)], 'Thinking…')).not.toContain('anyway');
});

it('offers nothing when the agent asked for nothing', () => {
  expect(htmlOf([said(null)])).not.toContain('anyway');
});
