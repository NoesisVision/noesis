import { ElementName } from '#backend/app/element-id';
import type { SourceLocation } from '#backend/app/system-model/system-model';
import type {
  DeclarationNode,
  NodeId,
  Specs,
} from '../../code-parsers/code-model';
import { type CodeArtifact, enclosingOf } from '../code/code-index';
import { byCodeUnit } from '../shared/ordering';
import { sentenceOf } from '../shared/sentence';
import { locationOrNull, locationOrUnknown } from '../shared/source-location';
import type { BuildContext } from './build-context';

export interface SpecEntry<Entry> {
  readonly artifact: CodeArtifact;
  readonly entry: Entry;
  readonly declaration: DeclarationNode | null;
}

export function specEntriesOf<Entry extends { readonly node: NodeId }>(
  list: (specs: Specs) => readonly Entry[],
  what: string,
  dropped: DroppedSpecs,
  context: BuildContext,
): SpecEntry<Entry>[] {
  const entries = context.code
    .specs()
    .flatMap(({ artifact, specs }) =>
      list(specs).map((entry) => ({
        artifact,
        entry,
        declaration: context.code.resolveIn(artifact, entry.node),
      })),
    )
    .sort(
      (a, b) =>
        byCodeUnit(a.entry.node, b.entry.node) ||
        byCodeUnit(a.artifact.id, b.artifact.id),
    );
  return entries.filter(({ entry, declaration }) => {
    if (
      declaration === null ||
      !(
        context.code.isExcluded(declaration) ||
        inExcludedNamespace(declaration, context)
      )
    ) {
      return true;
    }
    dropped.add(entry.node, 'which is excluded from the scan');
    context.diagnostics.debug(
      `${entry.node} is excluded from the scan; its ${what} is dropped`,
      declaration,
    );
    return false;
  });
}

function inExcludedNamespace(
  node: DeclarationNode,
  context: BuildContext,
): boolean {
  const { namespace } = enclosingOf(context.code, node);
  return namespace !== null && context.config.namespaces.excludes(namespace);
}

export class DroppedSpecs {
  private readonly reasons = new Map<NodeId, string>();

  add(node: NodeId, reason: string): void {
    if (!this.reasons.has(node)) this.reasons.set(node, reason);
  }

  reasonOf(node: NodeId): string {
    return this.reasons.get(node) ?? 'which no spec of the scan declares';
  }
}

export function specNameOf(
  { entry, declaration }: SpecEntry<{ node: NodeId; name: string }>,
  what: string,
  context: BuildContext,
): ElementName | null {
  const read = ElementName.safeParse(entry.name);
  if (read.success) return read.data;
  const fallback = ElementName.safeParse(sentenceOf(declaration?.name ?? ''));
  reportAt(
    fallback.success
      ? `${entry.node}: the ${what} name "${entry.name}" is no element name; "${fallback.data}" is used`
      : `${entry.node}: the ${what} name "${entry.name}" is no element name, nor is its identifier's; dropped`,
    declaration,
    context,
  );
  return fallback.success ? fallback.data : null;
}

export function sourceOf(declaration: DeclarationNode | null): SourceLocation {
  return declaration === null
    ? { path: '', startLine: null, endLine: null }
    : locationOrUnknown(declaration);
}

export function reportAt(
  message: string,
  declaration: DeclarationNode | null,
  context: BuildContext,
): void {
  context.diagnostics.infoAt(
    message,
    declaration === null ? null : locationOrNull(declaration),
  );
}

export interface SpecElements<Id, Record> {
  readonly records: readonly Record[];
  ofNode(node: NodeId): Id | null;
  whyNot(node: NodeId): string;
}

type NamedRecord<Id> = {
  id: Id;
  name: ElementName;
  definition: null;
  source: SourceLocation;
};

export function namedSpecElementsOf<Id extends string>(
  list: (specs: Specs) => readonly { node: NodeId; name: string }[],
  idOf: (name: ElementName) => Id,
  what: string,
  context: BuildContext,
): SpecElements<Id, NamedRecord<Id>> {
  const dropped = new DroppedSpecs();
  const records = new Map<Id, NamedRecord<Id>>();
  const byNode = new Map<NodeId, Id>();
  for (const found of specEntriesOf(list, what, dropped, context)) {
    const name = specNameOf(found, what, context);
    if (name === null) {
      dropped.add(found.entry.node, 'whose name is no element name');
      continue;
    }
    const id = idOf(name);
    byNode.set(found.entry.node, id);
    if (records.has(id)) continue;
    records.set(id, {
      id,
      name,
      definition: null,
      source: sourceOf(found.declaration),
    });
  }
  return {
    records: [...records.values()],
    ofNode: (node) => byNode.get(node) ?? null,
    whyNot: (node) => dropped.reasonOf(node),
  };
}
