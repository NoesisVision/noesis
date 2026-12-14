import type { BehaviorId } from '#backend/app/element-id';
import type { SourceLocation } from '#backend/app/system-model/system-model';
import type { NodeId } from '../../code-parsers/code-model';
import type { CodeArtifact } from '../code/code-index';
import type { Behaviors } from './behavior';
import type { BuildContext } from './build-context';

/**
 * The behavior a spec names by its method (D21, R12.2): every declaration
 * of one method finds one behavior. A method that is no behavior of the
 * scan is reported once, at what first names it.
 */
export class SpecBehaviors {
  private readonly behaviors: Behaviors;
  private readonly context: BuildContext;
  private readonly reported = new Set<NodeId>();

  constructor(behaviors: Behaviors, context: BuildContext) {
    this.behaviors = behaviors;
    this.context = context;
  }

  of(
    method: NodeId,
    artifact: CodeArtifact,
    namedAt: SourceLocation | null,
  ): BehaviorId | null {
    const node = this.context.code.resolveIn(artifact, method);
    const behavior = node === null ? null : this.behaviors.ofNode(node);
    if (behavior === null && !this.reported.has(method)) {
      this.reported.add(method);
      this.context.diagnostics.infoAt(
        `${method} is named as a behavior by a spec but is no behavior of the scan; what names it is dropped`,
        namedAt,
      );
    }
    return behavior;
  }
}
