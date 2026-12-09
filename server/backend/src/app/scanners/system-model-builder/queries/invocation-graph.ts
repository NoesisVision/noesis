import type { BehaviorId } from '#backend/app/element-id';
import type { MethodNode } from '../../code-parsers/code-model';
import { type CodeIndex, withOverridden } from '../code/code-index';

type BehaviorOf = (method: MethodNode) => BehaviorId | null;

export class InvocationGraph {
  private readonly code: CodeIndex;
  private readonly behaviorOf: BehaviorOf;
  private readonly reached = new Map<MethodNode, ReadonlySet<BehaviorId>>();

  constructor(code: CodeIndex, behaviorOf: BehaviorOf) {
    this.code = code;
    this.behaviorOf = behaviorOf;
  }

  behaviorsOfMethod(method: MethodNode): ReadonlySet<BehaviorId> {
    const found = new Set<BehaviorId>();
    for (const member of withOverridden(this.code, method)) {
      const behavior = this.behaviorOf(member);
      if (behavior !== null) found.add(behavior);
    }
    return found;
  }

  behaviorsReachedByCall(target: MethodNode | null): ReadonlySet<BehaviorId> {
    if (target === null) return new Set();
    const known = this.reached.get(target);
    if (known !== undefined) return known;
    const direct = this.behaviorsOfMethod(target);
    if (direct.size > 0) {
      this.reached.set(target, direct);
      return direct;
    }
    const reached = new Set<BehaviorId>();
    this.reached.set(target, reached);
    if (target.methodKind !== 'constructor') {
      for (const next of this.code.invocationsOf(target)) {
        for (const id of this.behaviorsReachedByCall(next.target)) {
          reached.add(id);
        }
      }
    }
    return reached;
  }
}
