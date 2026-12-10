import {
  BehaviorId,
  type BuildingBlockId,
  ElementName,
} from '#backend/app/element-id';
import type { ScannedBehavior } from '#backend/app/system-model/system-model';
import type { MethodNode, TypeNode } from '../../code-parsers/code-model';
import { withOverridden } from '../code/code-index';
import { locationOrUnknown } from '../shared/source-location';
import type { BuildContext } from './build-context';
import type { BuildingBlocks } from './building-block';
import { definitionOf } from './definition';
import { ElementIndex, type Elements } from './elements';

export type Behaviors = Elements<BehaviorId, ScannedBehavior, MethodNode> & {
  readonly chosen: readonly ChosenOverload[];
};

/** The overload that stands for a behavior: its signature is the behavior's. */
interface ChosenOverload {
  readonly id: BehaviorId;
  readonly method: MethodNode;
}

interface Found {
  readonly id: BehaviorId;
  readonly block: BuildingBlockId;
  readonly name: ElementName;
  readonly chosen: MethodNode;
  readonly declarations: readonly MethodNode[];
}

export function behaviorsOf(
  blocks: BuildingBlocks,
  context: BuildContext,
): Behaviors {
  const index = new ElementIndex<BehaviorId, MethodNode>(
    context.code,
    context.diagnostics,
  );
  const found: Found[] = [];
  for (const type of context.code.types()) {
    const block = blocks.ofNode(type);
    if (block === null) reportMarked(type, context);
    else found.push(...find(type, block, index, context));
  }
  return {
    ...index.withRecords(found.map((behavior) => recordOf(behavior, context))),
    chosen: found.map(({ id, chosen }) => ({ id, method: chosen })),
  };
}

function find(
  blockType: TypeNode,
  block: BuildingBlockId,
  index: ElementIndex<BehaviorId, MethodNode>,
  context: BuildContext,
): Found[] {
  const byName = new Map<ElementName, MethodNode[]>();
  for (const method of methodsOf(blockType, context)) {
    if (!isCandidate(method, context)) continue;
    const name = nameOf(method, context);
    const overloads = byName.get(name) ?? [];
    overloads.push(method);
    byName.set(name, overloads);
  }
  const found: Found[] = [];
  for (const [name, overloads] of byName) {
    const chosen = chosenOverloadOf(overloads);
    const id = BehaviorId.within(block, name);
    if (!index.add(id, overloads)) continue;
    found.push({ id, block, name, chosen, declarations: overloads });
  }
  return found;
}

function chosenOverloadOf(overloads: readonly MethodNode[]): MethodNode {
  return overloads.reduce((best, candidate) =>
    candidate.signature.parameters.length > best.signature.parameters.length
      ? candidate
      : best,
  );
}

function recordOf(
  { id, name, chosen, declarations }: Found,
  context: BuildContext,
): ScannedBehavior {
  return {
    id,
    name,
    definition: definitionOf(declarations, context),
    source: locationOrUnknown(chosen),
  };
}

function isCandidate(method: MethodNode, context: BuildContext): boolean {
  if (
    method.methodKind !== 'method' ||
    method.origin === 'generated' ||
    context.code.isExcluded(method)
  ) {
    return false;
  }
  if (markOf(method, context) !== null) return true;
  return (
    method.visibility === 'public' &&
    !context.code.isMemberReader(method) &&
    !context.profile.technicalMember(method, context.code)
  );
}

function nameOf(method: MethodNode, context: BuildContext): ElementName {
  for (const declaration of withOverridden(context.code, method)) {
    const override = markOf(declaration, context)?.name ?? null;
    if (override === null) continue;
    const parsed = ElementName.safeParse(override);
    if (parsed.success) return parsed.data;
    context.diagnostics.info(
      `${declaration.id}: the behavior name "${override}" is no element name; the code's name is used`,
      declaration,
    );
  }
  return ElementName.parse(method.name);
}

function reportMarked(type: TypeNode, context: BuildContext): void {
  if (context.code.rolesOf(type, 'behavior').length > 0) {
    context.diagnostics.info(
      `${type.id} is marked a behavior but is no building block; dropped`,
      type,
    );
  }
  for (const method of methodsOf(type, context)) {
    if (markOf(method, context) === null) continue;
    context.diagnostics.info(
      `${method.id} is marked a behavior but its type is no building block; dropped`,
      method,
    );
  }
}

function methodsOf(type: TypeNode, context: BuildContext): MethodNode[] {
  return context.code
    .membersOf(type)
    .filter((member): member is MethodNode => member.kind === 'method');
}

function markOf(node: MethodNode, context: BuildContext) {
  return context.code.rolesOf(node, 'behavior')[0] ?? null;
}
