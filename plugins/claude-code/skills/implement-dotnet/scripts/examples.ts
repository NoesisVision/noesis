import { type Design, type Element, kindOf, pathOf } from './design.ts';
import { governorOf } from './plan.ts';

interface Piece {
  kind: string;
  place: string;
  size: number;
  path?: string;
}

export function examplesOf(design: Design): string[] {
  const pieces = (...changes: ('added' | 'modified' | 'unchanged')[]) => [
    ...design
      .changed('building_block', ...changes)
      .filter((block) => hasBodies(design, block))
      .map((block) => blockPiece(design, block)),
    ...design
      .changed('scenario', ...changes)
      .flatMap((scenario) => specPiece(design, scenario)),
  ];
  const wanted = Map.groupBy(pieces('added'), ({ kind }) => kind);
  const known = Map.groupBy(
    pieces('modified', 'unchanged').filter(({ path }) => path !== undefined),
    ({ kind }) => kind,
  );
  return [...wanted]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([kind, these]) =>
        `- ${kind}: ${nearest(these, known.get(kind) ?? [])?.path ?? 'none'}`,
    );
}

const hasBodies = (design: Design, { id, type }: Element): boolean =>
  type === 'out_adapter' || design.from(id, 'exposes').length > 0;

const blockPiece = (design: Design, block: Element): Piece => ({
  kind: kindOfBlock(design, block),
  place: pathOf(block.id),
  size: design.from(block.id, 'exposes').length,
  path: mainFileOf(design, block),
});

function mainFileOf(
  design: Design,
  { id, source }: Element,
): string | undefined {
  const files = design
    .from(id, 'exposes')
    .flatMap(({ to }) => design.elements.get(to)?.source?.path ?? []);
  const [most] = [...Map.groupBy(files, (path) => path).values()].sort(
    (a, b) => b.length - a.length,
  );
  return most?.[0] ?? source?.path;
}

function specPiece(design: Design, { id, source }: Element): Piece[] {
  const [rule] = design.from(id, 'scenario_illustrates_rule');
  const governor = rule && governorOf(design, rule.to);
  const block = design.elements.get(design.blockOf(governor ?? '') ?? '');
  if (!rule || !block) return [];
  return [
    {
      kind: `specs of ${kindOfBlock(design, block)}`,
      place: pathOf(rule.to),
      size: design.to(rule.to, 'scenario_illustrates_rule').length,
      path: source?.path,
    },
  ];
}

function kindOfBlock(design: Design, { id, type }: Element): string {
  if (type === 'application_service' && design.handlesEvents(id))
    return 'event handler';
  const base = design
    .from(id, 'extends')
    .map(({ to }) => design.typeOf(to))
    .find((each) => each !== undefined);
  return type === 'out_adapter' && base
    ? `out_adapter of a ${base}`
    : (type ?? kindOf(id));
}

function nearest(
  wanted: readonly Piece[],
  known: readonly Piece[],
): Piece | undefined {
  return wanted
    .flatMap((piece) =>
      known.map((example) => ({
        example,
        shared: sharedModules(piece.place, example.place),
        difference: Math.abs(piece.size - example.size),
      })),
    )
    .sort((a, b) => b.shared - a.shared || a.difference - b.difference)[0]
    ?.example;
}

function sharedModules(one: string, other: string): number {
  const [names, others] = [one, other].map((place) => place.split('.'));
  const differs = names!.findIndex((name, index) => name !== others![index]);
  return differs < 0 ? names!.length : differs;
}
