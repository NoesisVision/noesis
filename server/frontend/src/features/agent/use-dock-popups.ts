import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalStorage } from '#/shared/design-system/hooks.ts';
import type { AgentSession } from '#backend/app/agent/agent-session.ts';
import {
  FADE_AFTER_MS,
  FADE_OUT_MS,
  freshPopups,
  itemNeedsYou,
  type PopupTone,
  popsUp,
  staysUntilDismissed,
  stillWorking,
  summaryOf,
  toneOf,
} from './agent-dock.model.ts';
import { groupTools, type TranscriptItem } from './agent.model.ts';

interface DockPopup {
  item: TranscriptItem;
  tone: PopupTone;
  fading: boolean;
}

interface Shown {
  id: string;
  fading: boolean;
}

export function useDockPopups(session: AgentSession | undefined) {
  const entries = session?.entries ?? [];
  const items = groupTools(entries);
  const latest = useRef({ items, status: session?.status ?? 'starting' });
  useEffect(() => {
    latest.current = { items, status: session?.status ?? 'starting' };
  });
  const known = useRef<Set<string> | null>(null);
  const [shown, setShown] = useState<Shown[]>([]);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [closedSummary, setClosedSummary] = useLocalStorage<string>({
    key: 'noesis.agent.closed-summary',
    defaultValue: '',
    getInitialValueInEffect: false,
  });
  const hovering = useRef(false);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const later = useCallback((run: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
  }, []);
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  const fade = useCallback(
    function fadeOut(id: string) {
      const { items: now, status } = latest.current;
      const item = now.find((candidate) => candidate.id === id);
      if (
        hovering.current ||
        (item !== undefined && stillWorking(item, now, status))
      ) {
        later(() => fadeOut(id), 1500);
        return;
      }
      setShown((all) =>
        all.map((popup) =>
          popup.id === id ? { ...popup, fading: true } : popup,
        ),
      );
      later(
        () => setShown((all) => all.filter((popup) => popup.id !== id)),
        FADE_OUT_MS,
      );
    },
    [later],
  );

  useEffect(() => {
    if (session === undefined) return;
    const all = groupTools(session.entries);
    if (known.current === null) {
      known.current = new Set(all.filter(popsUp).map(({ id }) => id));
      return;
    }
    const fresh = freshPopups(all, known.current);
    if (fresh.length === 0) return;
    for (const item of fresh) known.current.add(item.id);
    const lasting = fresh.filter(staysUntilDismissed);
    const answer = fresh.filter((item) => !staysUntilDismissed(item)).at(-1);
    setShown((before) => {
      const kept = before.filter(
        ({ id }) => answer === undefined || staying(all, id),
      );
      return [
        ...kept,
        ...lasting.map(({ id }) => ({ id, fading: false })),
        ...(answer === undefined ? [] : [{ id: answer.id, fading: false }]),
      ];
    });
    if (answer !== undefined) later(() => fade(answer.id), FADE_AFTER_MS);
  }, [session, later, fade]);

  const summary = summaryOf(entries, session?.status ?? 'starting');
  const shownIds = new Set(shown.map(({ id }) => id));
  const fadingIds = new Set(
    shown.filter(({ fading }) => fading).map(({ id }) => id),
  );
  const popups: DockPopup[] = items
    .filter(
      (item) =>
        item.id !== summary?.id &&
        !hidden.has(item.id) &&
        (itemNeedsYou(item) || shownIds.has(item.id)),
    )
    .map((item) => ({
      item,
      tone: toneOf(item),
      fading: fadingIds.has(item.id),
    }));

  return {
    summary: summary !== null && summary.id !== closedSummary ? summary : null,
    closeSummary: () => setClosedSummary(summary?.id ?? ''),
    popups,
    dismiss: (id: string) => {
      setShown((all) => all.filter((popup) => popup.id !== id));
      setHidden((all) => new Set([...all, id]));
    },
    onHoverChange: (inside: boolean) => {
      hovering.current = inside;
    },
  };
}

function staying(items: readonly TranscriptItem[], id: string): boolean {
  const item = items.find((candidate) => candidate.id === id);
  return item !== undefined && staysUntilDismissed(item);
}
