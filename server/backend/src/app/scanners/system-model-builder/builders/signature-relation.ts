import { ElementName } from '#backend/app/element-id';
import { OUTPUT_NAME } from '#backend/app/system-model/system-model';
import { optionalOf } from '../queries/type-resolver';
import { type Behaviors, chosenOverloadOf } from './behavior';
import type { BuildContext } from './build-context';
import type { BuildingBlocks } from './building-block';
import type { RelationOf } from './relation';

export function inputRelationsOf(
  behaviors: Behaviors,
  blocks: BuildingBlocks,
  context: BuildContext,
): RelationOf<'has_input'>[] {
  const relations: RelationOf<'has_input'>[] = [];
  for (const { id: from, nodes } of behaviors.found) {
    const method = chosenOverloadOf(nodes);
    const named = new Set<ElementName>();
    for (const [index, parameter] of method.signature.parameters.entries()) {
      const resolved = blocks.typeResolver.resolve(
        parameter.type,
        method,
        `parameter ${parameter.name}`,
      );
      if (resolved === null) continue;
      const name = ElementName.safeParse(parameter.name);
      if (!name.success || named.has(name.data)) {
        context.diagnostics.debug(
          `${method.id}: parameter ${parameter.name} has no word in the system model; left out`,
          method,
        );
        continue;
      }
      named.add(name.data);
      relations.push({
        kind: 'has_input',
        from,
        to: resolved.ref,
        name: name.data,
        cardinality: parameter.optional
          ? optionalOf(resolved.cardinality)
          : resolved.cardinality,
        position: index + 1,
      });
    }
  }
  return relations;
}

export function outputRelationsOf(
  behaviors: Behaviors,
  blocks: BuildingBlocks,
): RelationOf<'has_output'>[] {
  const relations: RelationOf<'has_output'>[] = [];
  for (const { id: from, nodes } of behaviors.found) {
    const method = chosenOverloadOf(nodes);
    const returned = blocks.typeResolver.resolve(
      method.signature.returnType,
      method,
      'its result',
    );
    if (returned === null) continue;
    relations.push({
      kind: 'has_output',
      from,
      to: returned.ref,
      name: OUTPUT_NAME,
      cardinality: returned.cardinality,
    });
  }
  return relations;
}
