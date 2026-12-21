import { useCallback, useEffect, useRef, useState } from 'react';
import type { AskViewAgent } from '#backend/app/views/ask-view-agent.ts';
import type { ViewAct } from '#backend/app/views/view-desk.ts';
import {
  type ChatCard,
  type ChatMessage,
  earlierOf,
  updateChat,
  viewAgentChat,
  workingWordsOf,
} from '../../view-agent-chat.ts';
import { askViewAgent } from '../../views.api.ts';

export interface Performed {
  card: ChatCard | null;
  undo: (() => void) | null;
}

export function useViewAgent(
  context: () => Pick<AskViewAgent, 'slices' | 'open'>,
  perform: (act: ViewAct) => Performed,
) {
  const [working, setWorking] = useState<string | null>(null);
  const asking = useRef<AbortController | null>(null);
  const undoLast = useRef<(() => void)[]>([]);
  useEffect(() => () => asking.current?.abort(), []);
  useEffect(() => {
    updateChat({
      messages: viewAgentChat
        .get()
        .messages.map((each) =>
          each.undoes === 'last' ? { ...each, undoes: null } : each,
        ),
    });
  }, []);

  const send = async (text: string, allowsMany = false) => {
    if (asking.current !== null) return;
    const controller = new AbortController();
    asking.current = controller;
    undoLast.current = [];
    const { messages } = viewAgentChat.get();
    let answer: ChatMessage = {
      id: Date.now() + 1,
      from: 'agent',
      text: '',
      cards: [],
      undoes: null,
      asksMany: null,
      failure: null,
    };
    const asked: ChatMessage = {
      ...answer,
      id: Date.now(),
      from: 'user',
      text,
    };
    const before = [
      ...messages.map((each) =>
        each.undoes === 'last' ? { ...each, undoes: null } : each,
      ),
      asked,
    ];
    const show = (change: Partial<ChatMessage>) => {
      answer = { ...answer, ...change };
      updateChat({ messages: [...before, answer] });
    };
    updateChat({ messages: before, draft: '' });
    setWorking(workingWordsOf(null));
    let hasWorked = false;
    try {
      const question = {
        message: text,
        earlier: earlierOf(messages),
        ...context(),
        allowsMany,
      };
      for await (const event of askViewAgent(question, controller.signal)) {
        switch (event.kind) {
          case 'text':
            show({
              text:
                hasWorked && answer.text !== ''
                  ? `${answer.text}\n${event.text}`
                  : answer.text + event.text,
            });
            hasWorked = false;
            break;
          case 'working':
            hasWorked = true;
            setWorking(workingWordsOf(event.tool));
            break;
          case 'act': {
            const { card, undo } = perform(event.act);
            if (undo !== null) undoLast.current.push(undo);
            show({
              cards: card === null ? answer.cards : [...answer.cards, card],
              undoes: undoLast.current.length > 0 ? 'last' : null,
            });
            break;
          }
          case 'asks_many':
            show({ asksMany: event.elements });
            break;
          case 'failed':
            show({ failure: event.reason });
        }
      }
    } catch {
      if (!controller.signal.aborted) show({ failure: 'stopped_working' });
    } finally {
      asking.current = null;
      setWorking(null);
    }
  };

  const undo = useCallback((id: number) => {
    for (const each of undoLast.current.toReversed()) each();
    undoLast.current = [];
    updateChat({
      messages: viewAgentChat
        .get()
        .messages.map((each) =>
          each.id === id ? { ...each, undoes: 'done' } : each,
        ),
    });
  }, []);

  const stop = useCallback(() => asking.current?.abort(), []);

  return { working, send, stop, undo };
}
