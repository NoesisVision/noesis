import type { ElementId } from '#backend/app/element-id';
import type { DeclarationNode } from '../../code-parsers/code-model';
import type { CodeIndex } from '../code/code-index';
import type { Diagnostics } from '../shared/diagnostics';

interface FoundElement<
  Id extends ElementId,
  Node extends DeclarationNode = DeclarationNode,
> {
  readonly id: Id;
  readonly nodes: readonly Node[];
}

export interface Elements<
  Id extends ElementId,
  Record extends { readonly id: Id },
  Node extends DeclarationNode = DeclarationNode,
> {
  readonly records: readonly Record[];
  readonly found: readonly FoundElement<Id, Node>[];
  ofNode(node: DeclarationNode): Id | null;
  nodesOf(id: Id): readonly Node[];
}

export class ElementIndex<
  Id extends ElementId,
  Node extends DeclarationNode = DeclarationNode,
> {
  private readonly code: CodeIndex;
  private readonly diagnostics: Diagnostics;
  private readonly byId = new Map<Id, readonly Node[]>();
  private readonly byNode = new Map<DeclarationNode, Id>();

  constructor(code: CodeIndex, diagnostics: Diagnostics) {
    this.code = code;
    this.diagnostics = diagnostics;
  }

  add(id: Id, nodes: readonly Node[]): boolean {
    const taken = this.byId.get(id);
    if (taken !== undefined) {
      this.reportTaken(nodes, taken);
      return false;
    }
    this.byId.set(id, nodes);
    for (const node of nodes) this.byNode.set(node, id);
    return true;
  }

  ofNode(node: DeclarationNode): Id | null {
    return this.byNode.get(node) ?? null;
  }

  nodesOf(id: Id): readonly Node[] {
    return this.byId.get(id) ?? [];
  }

  withRecords<Record extends { readonly id: Id }>(
    records: readonly Record[],
  ): Elements<Id, Record, Node> {
    return {
      records,
      found: [...this.byId].map(([id, nodes]) => ({ id, nodes })),
      ofNode: (node) => this.ofNode(node),
      nodesOf: (id) => this.nodesOf(id),
    };
  }

  private reportTaken(dropped: readonly Node[], taken: readonly Node[]): void {
    const [node] = dropped;
    const [first] = taken;
    if (node === undefined) return;
    const by =
      first === undefined
        ? `is already registered`
        : `has the id of ${first.id} in ${this.code.artifactIdOf(first)}, which came first`;
    this.diagnostics.info(
      `${node.id} in ${this.code.artifactIdOf(node)} ${by}; dropped`,
      node,
    );
  }
}
