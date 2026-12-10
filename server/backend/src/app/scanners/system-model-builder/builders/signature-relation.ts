import { ElementName } from '#backend/app/element-id';
import { OUTPUT_NAME } from '#backend/app/system-model/system-model';
import { optionalOf } from '../queries/type-resolver';
import type { Behaviors } from './behavior';
import type { BuildContext } from './build-context';
import type { BuildingBlocks } from './building-block';
import type { RelationOf } from './relation';

export function inputRelationsOf(
  behaviors: Behaviors,
  blocks: BuildingBlocks,
  context: BuildContext,
): RelationOf<'has_input'>[] {
  const relations: RelationOf<'has_input'>[] = [];
  for (const { id: from, method: declaredBy } of behaviors.chosen) {
    const named = new Set<ElementName>();
    for (const [
      index,
      parameter,
    ] of declaredBy.signature.parameters.entries()) {
      if (context.code.isParameterExcluded(declaredBy, parameter.name)) {
        continue;
      }
      const resolved = blocks.typeResolver.resolve(
        parameter.type,
        declaredBy,
        `parameter ${parameter.name}`,
      );
      if (resolved === null) continue;
      const name = ElementName.safeParse(parameter.name);
      if (!name.success || named.has(name.data)) {
        context.diagnostics.debug(
          `${declaredBy.id}: parameter ${parameter.name} has no word in the system model; left out`,
          declaredBy,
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
  context: BuildContext,
): RelationOf<'has_output'>[] {
  const relations: RelationOf<'has_output'>[] = [];
  for (const { id: from, method: declaredBy } of behaviors.chosen) {
    if (context.code.isReturnExcluded(declaredBy)) continue;
    const returned = blocks.typeResolver.resolve(
      declaredBy.signature.returnType,
      declaredBy,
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
