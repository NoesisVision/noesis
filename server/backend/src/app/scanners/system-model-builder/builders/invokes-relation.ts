import type { BehaviorId } from '#backend/app/element-id';
import type { SourceSpan } from '../../code-parsers/code-model';
import { InvocationGraph } from '../queries/invocation-graph';
import { byCodeUnit } from '../shared/ordering';
import type { Behaviors } from './behavior';
import type { BuildContext } from './build-context';
import type { RelationOf } from './relation';

interface Call {
  readonly site: SourceSpan;
  readonly targets: ReadonlySet<BehaviorId>;
}

export function invokesRelationsOf(
  behaviors: Behaviors,
  context: BuildContext,
): RelationOf<'behavior_invokes_behavior'>[] {
  const graph = new InvocationGraph(context.code, (method) =>
    behaviors.ofNode(method),
  );
  const calls = new Map<BehaviorId, Call[]>();
  for (const caller of context.code.methods()) {
    const invocations = context.code.invocationsOf(caller);
    if (invocations.length === 0) continue;
    const sources = graph.behaviorsOfMethod(caller);
    if (sources.size === 0) continue;
    for (const { target, site } of invocations) {
      const targets = graph.behaviorsReachedByCall(target);
      if (targets.size === 0) continue;
      for (const source of sources) {
        const made = calls.get(source);
        if (made === undefined) calls.set(source, [{ site, targets }]);
        else made.push({ site, targets });
      }
    }
  }
  return [...calls].flatMap(([from, made]) => invocationsOf(from, made));
}

function invocationsOf(
  from: BehaviorId,
  calls: readonly Call[],
): RelationOf<'behavior_invokes_behavior'>[] {
  const targets: BehaviorId[] = [];
  for (const { targets: reached } of [...calls].sort(bySite)) {
    for (const target of [...reached].sort(byCodeUnit)) {
      if (target !== from && !targets.includes(target)) targets.push(target);
    }
  }
  return targets.map((to, index) => ({
    kind: 'behavior_invokes_behavior',
    from,
    to,
    order: index + 1,
  }));
}

function bySite(a: Call, b: Call): number {
  return (
    byCodeUnit(a.site.file, b.site.file) ||
    a.site.startLine - b.site.startLine ||
    a.site.startColumn - b.site.startColumn
  );
}
