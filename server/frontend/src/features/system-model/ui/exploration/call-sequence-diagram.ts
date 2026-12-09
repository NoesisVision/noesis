import type { MermaidSequenceDb } from '#/shared/ui/mermaid-canvas/mermaid-sequence.ts';
import type {
  Fold,
  FoldedSequence,
  SequenceCall,
} from '../../call-sequence.ts';

/*
 * A sequence of calls handed to the canvas that draws mermaid's sequence
 * diagrams (mermaid-sequence.ts), as mermaid's parser would have read it:
 * no text to write and parse again, and no mermaid to load. With more than
 * one entry point, each one's calls sit in a frame named for it. Each call
 * keeps its own id, and each fold is a placeholder on its lifeline, so the
 * canvas can move from one drawing to the next. Calls shown though folded by
 * default stay marked as such; the lifeline the sequence is read for is
 * tinted, and those reached only by folded calls drawn quiet. Each entry
 * point's calls open with the entry point itself, called from outside.
 */

const LINETYPE = {
  SOLID: 0,
  DOTTED: 1,
  RECT_START: 22,
  RECT_END: 23,
  FOLD: 90,
  FOLDED_START: 91,
  FOLDED_END: 92,
  FOUND: 93,
} as const;

type Message = ReturnType<MermaidSequenceDb['getMessages']>[number];

/** How a call's label says what became of it. */
export const callWords = ({ label, mark }: SequenceCall): string =>
  mark === 'cycle' ? `↺ ${label}` : mark === 'repeat' ? `${label} ⤴` : label;

const counted = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

/** What a fold's badge says it leaves out. */
export const foldWords = ({ calls, lifelines }: Fold): string =>
  [counted(calls, 'call'), lifelines > 0 && counted(lifelines, 'lifeline')]
    .filter(Boolean)
    .join(' · ');

/** Read as text, not as mermaid's markup: a name's `__`, `**` or backticks are kept. */
const plain = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('_', '&#95;')
    .replaceAll('*', '&#42;')
    .replaceAll('`', '&#96;');

/** What names the frame round an entry point's calls, before the entry point's id. */
export const ENTRY_FRAME = 'entry:';

/** The canvas's id of a call's line. */
export const lineIdOf = (call: { id: string }) => `message-${call.id}`;

export function sequenceDbOf(
  sequence: FoldedSequence,
  /** What an entry point's frame is called. */
  entryName: (id: string) => string,
  /** The lifeline the sequence is read for. */
  lane: string,
): {
  db: MermaidSequenceDb;
  /** The canvas's ids of the calls to the behavior. */
  through: ReadonlySet<string>;
} {
  const names = new Map(
    sequence.lifelines.map(({ id, name }) => [id, plain(name)]),
  );
  const framed = sequence.runs.length > 1;
  const messages: Message[] = [];
  const through = new Set<string>();
  // The lifelines the calls shown by default reach.
  const kept = new Set([lane]);
  for (const { entry, start, items } of sequence.runs) {
    if (framed)
      messages.push({
        type: LINETYPE.RECT_START,
        id: ENTRY_FRAME + entry,
        message: plain(`From ${entryName(entry)}`),
      });
    if (start.through) through.add(lineIdOf(start));
    messages.push({
      type: LINETYPE.FOUND,
      id: start.id,
      to: start.lane,
      message: plain(start.label),
    });
    // A run of calls shown though folded by default, marked as one.
    let opened: SequenceCall[] = [];
    const close = () => {
      if (opened.length === 0) return;
      messages.splice(messages.length - opened.length, 0, {
        type: LINETYPE.FOLDED_START,
        id: `fold:${opened[0]!.id}:band`,
        message: `Folded by default · ${counted(opened.length, 'call')}`,
      });
      messages.push({ type: LINETYPE.FOLDED_END });
      opened = [];
    };
    for (const item of items) {
      if (item.kind === 'call' && !item.call.kept) opened.push(item.call);
      else close();
      if (item.kind === 'fold') {
        kept.add(item.fold.lane);
        messages.push({
          type: LINETYPE.FOLD,
          id: item.fold.id,
          from: item.fold.lane,
          to: item.fold.lane,
          message: foldWords(item.fold),
        });
        continue;
      }
      const { call } = item;
      if (call.kept) kept.add(call.from).add(call.to);
      if (call.through) through.add(lineIdOf(call));
      messages.push({
        id: call.id,
        from: call.from,
        to: call.to,
        message: plain(callWords(call)),
        // A cycle is drawn and not followed: its line dotted.
        type: call.mark === 'cycle' ? LINETYPE.DOTTED : LINETYPE.SOLID,
      });
    }
    close();
    if (framed) messages.push({ type: LINETYPE.RECT_END });
  }
  return {
    db: {
      getActorKeys: () => sequence.lifelines.map(({ id }) => id),
      getActor: (id) => ({ description: names.get(id) ?? id }),
      getMessages: () => messages,
      LINETYPE,
      PLACEMENT: {},
      getLanes: () => [lane],
      getQuiet: () =>
        sequence.lifelines.map(({ id }) => id).filter((id) => !kept.has(id)),
      // Every lifeline is an element, with the menu of what to do with it
      // and its kind's icon.
      getMenus: () => sequence.lifelines.map(({ id }) => id),
      getIcons: () => sequence.lifelines.map(({ id }) => id),
    },
    through,
  };
}
