import {
  type Relation,
  SystemModel,
} from '#backend/app/system-model/system-model';

/*
 * A model of modules and building blocks, each building block in the module
 * its id names, each behavior on the building block its id names: only the
 * relations a case writes besides.
 */
export const pathOf = (id: string) => id.slice(id.indexOf('|') + 1);
const parentPathOf = (id: string) =>
  pathOf(id).split('.').slice(0, -1).join('.');
const nameOf = (id: string) => pathOf(id).split('.').at(-1)!;
const source = { path: 'src/Code.cs' };

export function modelOf(
  buildingBlocks: string[],
  behaviors: string[],
  relations: Relation[],
): SystemModel {
  const modules = new Set<string>();
  for (const block of buildingBlocks) {
    const parts = parentPathOf(block).split('.');
    for (let depth = 1; depth <= parts.length; depth += 1)
      modules.add(`module|${parts.slice(0, depth).join('.')}`);
  }
  return SystemModel.parse({
    id: '01a0d22d-7f47-76b9-abd4-bd21d66a1d17',
    name: 'shop',
    scanned_at: '2026-12-15T10:00:00.000Z',
    modules: [...modules].map((id) => ({ id, name: nameOf(id), source })),
    buildingBlocks: buildingBlocks.map((id) => ({
      id,
      name: nameOf(id),
      type: 'aggregate',
      source,
    })),
    behaviors: behaviors.map((id) => ({ id, name: nameOf(id), source })),
    relations: [
      ...[...modules].flatMap((id) =>
        parentPathOf(id) === ''
          ? []
          : [
              {
                kind: 'module_contains_module',
                from: `module|${parentPathOf(id)}`,
                to: id,
              },
            ],
      ),
      ...buildingBlocks.map((id) => ({
        kind: 'module_contains_block',
        from: `module|${parentPathOf(id)}`,
        to: id,
      })),
      ...behaviors.map((id) => ({
        kind: 'exposes',
        from: `building_block|${parentPathOf(id)}`,
        to: id,
      })),
      ...relations,
    ],
  });
}

export const state = (from: string, to: string, name = nameOf(to)): Relation =>
  ({ kind: 'has_state', from, to, name, cardinality: '1' }) as Relation;
export const invokes = (from: string, to: string, order = 1): Relation =>
  ({ kind: 'behavior_invokes_behavior', from, to, order }) as Relation;
export const input = (
  from: string,
  to: string,
  name = nameOf(to),
  position = 1,
): Relation =>
  ({
    kind: 'has_input',
    from,
    to,
    name,
    cardinality: '1',
    position,
  }) as Relation;
export const output = (from: string, to: string): Relation =>
  ({
    kind: 'has_output',
    from,
    to,
    name: 'result',
    cardinality: '1',
  }) as Relation;
export const extending = (from: string, to: string): Relation =>
  ({ kind: 'extends', from, to }) as Relation;
