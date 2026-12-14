import {
  BehaviorId,
  type BuildingBlockId,
  type ElementName,
} from '#backend/app/element-id';
import type { ScannedBehavior } from '#backend/app/system-model/system-model';
import type { MethodNode, TypeNode } from '../../code-parsers/code-model';
import { locationOrUnknown } from '../shared/source-location';
import { behaviorNamesOf } from './behavior-name';
import { type WorkSignature, workSignatureOf } from './behavior-signature';
import type { BuildContext } from './build-context';
import type { BuildingBlocks } from './building-block';
import { definitionOf } from './definition';
import { ElementIndex, type Elements } from './elements';

export type Behaviors = Elements<BehaviorId, ScannedBehavior, MethodNode> & {
  readonly signatures: readonly BehaviorSignature[];
};

/** A behavior, its method, and what it takes and gives. */
interface BehaviorSignature {
  readonly id: BehaviorId;
  readonly method: MethodNode;
  readonly work: WorkSignature;
}

interface Found extends BehaviorSignature {
  readonly name: ElementName;
}

/** Every method that is a behavior is one, overloads included (D21). */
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
    else found.push(...find(type, block, blocks, index, context));
  }
  return {
    ...index.withRecords(found.map((behavior) => recordOf(behavior, context))),
    signatures: found.map(({ id, method, work }) => ({ id, method, work })),
  };
}

function find(
  blockType: TypeNode,
  block: BuildingBlockId,
  blocks: BuildingBlocks,
  index: ElementIndex<BehaviorId, MethodNode>,
  context: BuildContext,
): Found[] {
  const methods = methodsOf(blockType, context).filter((method) =>
    isCandidate(method, context),
  );
  const ofApplicationService =
    blocks.kinds.kindOf(block) === 'application_service';
  const found: Found[] = [];
  for (const [method, name] of behaviorNamesOf(methods, context)) {
    const id = BehaviorId.within(block, name);
    if (!index.add(id, [method])) continue;
    const work = workSignatureOf(method, ofApplicationService, context);
    found.push({ id, name, method, work });
  }
  return found;
}

function recordOf(
  { id, name, method }: Found,
  context: BuildContext,
): ScannedBehavior {
  return {
    id,
    name,
    definition: definitionOf([method], context),
    source: locationOrUnknown(method),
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
