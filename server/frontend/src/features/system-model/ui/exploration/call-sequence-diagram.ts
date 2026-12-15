import type { MermaidSequenceDb } from '#/shared/ui/mermaid-canvas/mermaid-sequence.ts';
import type {
  Fold,
  FoldedSequence,
  SequenceCall,
} from '../../call-sequence.ts';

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

export const callWords = ({ label, mark }: SequenceCall): string =>
  mark === 'cycle' ? `↺ ${label}` : mark === 'repeat' ? `${label} ⤴` : label;

const counted = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

export const foldWords = ({ calls, lifelines }: Fold): string =>
  [counted(calls, 'call'), lifelines > 0 && counted(lifelines, 'lifeline')]
    .filter(Boolean)
    .join(' · ');

const plain = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('_', '&#95;')
    .replaceAll('*', '&#42;')
    .replaceAll('`', '&#96;');

export const ENTRY_FRAME = 'entry:';

export const lineIdOf = (call: { id: string }) => `message-${call.id}`;

export function sequenceDbOf(
  sequence: FoldedSequence,
  entryName: (id: string) => string,
  lane: string,
): {
  db: MermaidSequenceDb;
  through: ReadonlySet<string>;
} {
  const names = new Map(
    sequence.lifelines.map(({ id, name }) => [id, plain(name)]),
  );
  const framed = sequence.runs.length > 1;
  const messages: Message[] = [];
  const through = new Set<string>();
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
      getMenus: () => sequence.lifelines.map(({ id }) => id),
      getIcons: () => sequence.lifelines.map(({ id }) => id),
    },
    through,
  };
}
