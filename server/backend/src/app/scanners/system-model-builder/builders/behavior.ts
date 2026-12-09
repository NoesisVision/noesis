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

export type Behaviors = Elements<BehaviorId, ScannedBehavior, MethodNode>;

interface Found {
  readonly id: BehaviorId;
  readonly block: BuildingBlockId;
  readonly name: ElementName;
  readonly chosen: MethodNode;
  readonly overloads: readonly MethodNode[];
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
  return index.withRecords(
    found.map((behavior) => recordOf(behavior, context)),
  );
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
    found.push({ id, block, name, chosen, overloads });
  }
  return found;
}

export function chosenOverloadOf(overloads: readonly MethodNode[]): MethodNode {
  return overloads.reduce((best, candidate) =>
    candidate.signature.parameters.length > best.signature.parameters.length
      ? candidate
      : best,
  );
}

function recordOf(
  { id, name, chosen, overloads }: Found,
  context: BuildContext,
): ScannedBehavior {
  return {
    id,
    name,
    definition: definitionOf(overloads, context),
    source: locationOrUnknown(chosen),
  };
}

function isCandidate(method: MethodNode, context: BuildContext): boolean {
  if (method.methodKind !== 'method' || method.origin === 'generated') {
    return false;
  }
  if (markOf(method, context) !== null) return true;
  return (
    method.visibility === 'public' &&
    !context.code.isStateReader(method) &&
    !context.profile.technicalMember(method, context.code)
  );
}

function nameOf(method: MethodNode, context: BuildContext): ElementName {
  for (const member of withOverridden(context.code, method)) {
    const override = markOf(member, context)?.name ?? null;
    if (override === null) continue;
    const parsed = ElementName.safeParse(override);
    if (parsed.success) return parsed.data;
    context.diagnostics.info(
      `${member.id}: the behavior name "${override}" is no element name; the code's name is used`,
      member,
    );
  }
  return ElementName.parse(method.name);
}

function reportMarked(type: TypeNode, context: BuildContext): void {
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

function markOf(method: MethodNode, context: BuildContext) {
  return context.code.rolesOf(method, 'behavior')[0] ?? null;
}
