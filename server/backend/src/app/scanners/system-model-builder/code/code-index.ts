import type {
  CodeModelFile,
  DeclarationNode,
  FieldNode,
  Metadata,
  MethodNode,
  NamespaceNode,
  NodeId,
  Parameter,
  ParseManifest,
  NodeRole,
  PropertyNode,
  SourceSpan,
  PlatformType,
  Specs,
  StubNode,
  TypeNode,
  TypeRef,
} from '../../code-parsers/code-model';
import { specsOf } from '../../code-parsers/code-model';

export interface Invocation {
  readonly target: MethodNode | null;
  readonly site: SourceSpan;
}

export type Holding =
  | { readonly declaredBy: PropertyNode | FieldNode; readonly parameter: null }
  | { readonly declaredBy: MethodNode; readonly parameter: Parameter };

export interface CodeArtifact {
  readonly id: NodeId;
  readonly name: string;
  readonly rootDirectory: string | null;
  readonly library: { readonly name: string | null } | null;
  readonly deployableUnit: { readonly name: string | null } | null;
  readonly layer: string | null;
  readonly excluded: boolean;
}

export type Layer = NonNullable<Metadata['layer']>;

/** Why a node is left out of the scan: what carries the mark that reaches it. */
export type ExclusionCause =
  | { readonly kind: 'own' }
  | { readonly kind: 'enclosing'; readonly type: TypeNode }
  | { readonly kind: 'namespace'; readonly marker: NodeId }
  | { readonly kind: 'artifact' };

export interface Enclosing {
  readonly types: readonly TypeNode[];
  readonly namespace: string | null;
}

class IndexedArtifact {
  readonly id: NodeId;
  readonly file: CodeModelFile;
  readonly nodes = new Map<NodeId, DeclarationNode>();
  readonly parentOf = new Map<NodeId, NodeId>();
  readonly childrenOf = new Map<NodeId, NodeId[]>();
  readonly supertypesOf = new Map<NodeId, TypeRef[]>();
  readonly overriddenMembersOf = new Map<NodeId, NodeId[]>();
  readonly invocationsOf = new Map<
    NodeId,
    { to: NodeId; site: SourceSpan }[]
  >();
  readonly memberReaders = new Set<NodeId>();
  readonly holdingsOf = new Map<
    NodeId,
    { to: NodeId; parameter: string | null }[]
  >();
  readonly metadataOf = new Map<NodeId, Metadata>();
  readonly stubs = new Map<NodeId, StubNode>();
  readonly excludedNamespaces: ReadonlyMap<NodeId, NodeId>;
  readonly globalNamespaceExcluders: readonly NodeId[];
  readonly sourceDependencies: readonly NodeId[];
  readonly summary: CodeArtifact;
  lookupOrder: readonly IndexedArtifact[] = [this];

  constructor(file: CodeModelFile) {
    this.id = file.artifact.id;
    this.file = file;
    for (const node of file.nodes) this.nodes.set(node.id, node);
    for (const stub of file.stubs) this.stubs.set(stub.id, stub);
    for (const edge of file.edges) {
      switch (edge.kind) {
        case 'CONTAINS':
          this.parentOf.set(edge.to, edge.from);
          push(this.childrenOf, edge.from, edge.to);
          break;
        case 'EXTENDS':
        case 'IMPLEMENTS':
          push(this.supertypesOf, edge.from, edge.to);
          break;
        case 'OVERRIDES':
        case 'IMPLEMENTS_MEMBER':
          push(this.overriddenMembersOf, edge.from, edge.to);
          break;
        case 'INVOKES':
          push(this.invocationsOf, edge.from, {
            to: edge.to,
            site: edge.site.location,
          });
          break;
        case 'EXPOSES_STATE':
          if (edge.through !== null) this.memberReaders.add(edge.through);
          break;
        case 'HOLDS':
          push(this.holdingsOf, edge.from, {
            to: edge.to,
            parameter: edge.parameter,
          });
          break;
        default:
          break;
      }
    }
    for (const metadata of file.metadata ?? []) {
      this.metadataOf.set(metadata.node, metadata);
    }
    const namespaces = namespacesExcludedIn(this);
    this.excludedNamespaces = namespaces.excluded;
    this.globalNamespaceExcluders = namespaces.globalExcluders;
    this.sourceDependencies = file.artifact.dependencies
      .filter((dependency) => dependency.kind === 'source')
      .map((dependency) => dependency.id);
    this.summary = summaryOf(file, this.metadataOf.get(this.id));
  }

  /** The type whose mark excludes the namespace: its own, else that of a namespace above it. */
  namespaceExcluderOf(namespace: NodeId): NodeId | null {
    for (const [excluded, marker] of this.excludedNamespaces) {
      if (namespace === excluded || namespace.startsWith(`${excluded}.`)) {
        return marker;
      }
    }
    return null;
  }

  excludes(node: NodeId): boolean {
    const excluded = this.metadataOf.get(node)?.excluded;
    return (
      excluded !== undefined &&
      !this.globalNamespaceExcluders.includes(node) &&
      !(excluded === 'namespace' && this.isNested(node))
    );
  }

  /** Whether the node is declared inside a type. */
  isNested(node: NodeId): boolean {
    const parent = this.parentOf.get(node);
    return parent !== undefined && this.nodes.get(parent)?.kind === 'type';
  }

  /** The nested types whose mark names their namespace, which a nested type cannot exclude. */
  nestedNamespaceExcluders(): NodeId[] {
    return [...this.metadataOf]
      .filter(
        ([node, { excluded }]) =>
          excluded === 'namespace' && this.isNested(node),
      )
      .map(([node]) => node);
  }
}

/**
 * The namespaces a type of the artifact excludes, each with the first type
 * that does. A mark for the global namespace reaches nothing, as a layer
 * named for it does not, and neither does one on a nested type, which
 * cannot speak for a namespace: the types of both are kept apart.
 */
function namespacesExcludedIn(artifact: IndexedArtifact): {
  excluded: Map<NodeId, NodeId>;
  globalExcluders: NodeId[];
} {
  const excluded = new Map<NodeId, NodeId>();
  const globalExcluders: NodeId[] = [];
  for (const [node, metadata] of artifact.metadataOf) {
    if (metadata.excluded !== 'namespace') continue;
    const parent = artifact.parentOf.get(node);
    if (parent === undefined) continue;
    const parentKind = artifact.nodes.get(parent)?.kind;
    if (parentKind !== 'namespace') continue;
    if (namespaceName(parent) === null) globalExcluders.push(node);
    else if (!excluded.has(parent)) excluded.set(parent, node);
  }
  return { excluded, globalExcluders };
}

function summaryOf(
  { artifact }: CodeModelFile,
  metadata: Metadata | undefined,
): CodeArtifact {
  const named = (kind: 'library' | 'deployableUnit') => {
    const role = metadata?.roles.find((candidate) => candidate.kind === kind);
    return role === undefined ? null : { name: role.name };
  };
  const excluded = metadata?.excluded !== undefined;
  return {
    id: artifact.id,
    name: artifact.name,
    rootDirectory: artifact.rootDirectory,
    library: excluded ? null : named('library'),
    deployableUnit: excluded ? null : named('deployableUnit'),
    layer: excluded ? null : (metadata?.layer?.name ?? null),
    excluded,
  };
}

const NO_ROLES: readonly never[] = [];

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list === undefined) map.set(key, [value]);
  else list.push(value);
}

export class CodeIndex {
  private readonly indexedArtifacts: readonly IndexedArtifact[];
  private readonly artifactByNode = new Map<DeclarationNode, IndexedArtifact>();
  private readonly indexedBySummary = new Map<CodeArtifact, IndexedArtifact>();
  private readonly summaries: readonly CodeArtifact[];
  private readonly platformTypes = new Map<string, PlatformType>();
  private readonly exclusions = new Map<
    DeclarationNode,
    ExclusionCause | null
  >();

  constructor(manifest: ParseManifest, files: readonly CodeModelFile[]) {
    const byId = new Map(
      files.map((file) => [file.artifact.id, new IndexedArtifact(file)]),
    );
    this.indexedArtifacts = manifest.artifacts.flatMap(({ id }) => {
      const artifact = byId.get(id);
      return artifact === undefined ? [] : [artifact];
    });
    for (const platformType of manifest.platformTypes ?? []) {
      this.platformTypes.set(platformType.type, platformType);
    }
    this.summaries = this.indexedArtifacts.map(({ summary }) => summary);
    for (const artifact of this.indexedArtifacts) {
      this.indexedBySummary.set(artifact.summary, artifact);
      artifact.lookupOrder = lookupOrderOf(artifact, byId);
      for (const node of artifact.file.nodes) {
        if (this.artifactByNode.has(node)) {
          throw new Error(
            `The node ${node.id} is held by two artifacts; every artifact file must hold its own nodes.`,
          );
        }
        this.artifactByNode.set(node, artifact);
      }
    }
  }

  types(): TypeNode[] {
    return this.nodesOfKind('type');
  }

  namespaces(): NamespaceNode[] {
    return this.nodesOfKind('namespace');
  }

  methods(): MethodNode[] {
    return this.nodesOfKind('method');
  }

  parentOf(node: DeclarationNode): DeclarationNode | null {
    const artifact = this.indexedArtifactOf(node);
    const parent = artifact.parentOf.get(node.id);
    return parent === undefined ? null : (artifact.nodes.get(parent) ?? null);
  }

  membersOf(type: TypeNode): DeclarationNode[] {
    const artifact = this.indexedArtifactOf(type);
    return (artifact.childrenOf.get(type.id) ?? []).flatMap((id) => {
      const member = artifact.nodes.get(id);
      return member === undefined ? [] : [member];
    });
  }

  supertypesOf(type: TypeNode): readonly TypeRef[] {
    return this.indexedArtifactOf(type).supertypesOf.get(type.id) ?? [];
  }

  resolve(id: NodeId, from: DeclarationNode): DeclarationNode | null {
    return this.resolveIn(this.artifactOf(from), id);
  }

  /** The node of the id, looked up from the artifact as from any of its nodes. */
  resolveIn(artifact: CodeArtifact, id: NodeId): DeclarationNode | null {
    for (const each of this.indexedOf(artifact).lookupOrder) {
      const node = each.nodes.get(id);
      if (node !== undefined) return node;
    }
    return null;
  }

  /** What the artifact of the node knows of a declaration outside the scan. */
  stubOf(id: NodeId, from: DeclarationNode): StubNode | null {
    return this.indexedArtifactOf(from).stubs.get(id) ?? null;
  }

  /** The specs each artifact declares; none of an excluded artifact. */
  specs(): readonly {
    readonly artifact: CodeArtifact;
    readonly specs: Specs;
  }[] {
    return this.indexedArtifacts
      .filter(({ summary }) => !summary.excluded)
      .map(({ summary, file }) => ({
        artifact: summary,
        specs: specsOf(file),
      }));
  }

  overriddenMembersOf(method: MethodNode): MethodNode[] {
    const ids = this.indexedArtifactOf(method).overriddenMembersOf.get(
      method.id,
    );
    return (ids ?? []).flatMap((id) => {
      const member = this.resolve(id, method);
      return member?.kind === 'method' ? [member] : [];
    });
  }

  invocationsOf(method: MethodNode): Invocation[] {
    const calls = this.indexedArtifactOf(method).invocationsOf.get(method.id);
    return (calls ?? []).map(({ to, site }) => {
      const target = this.resolve(to, method);
      return { target: target?.kind === 'method' ? target : null, site };
    });
  }

  platformTypeOf(type: string): PlatformType | null {
    return this.platformTypes.get(type) ?? null;
  }

  holdingsOf(type: TypeNode): Holding[] {
    const artifact = this.indexedArtifactOf(type);
    return (artifact.holdingsOf.get(type.id) ?? []).flatMap(
      ({ to, parameter }) => {
        const holding = holdingOf(artifact.nodes.get(to), parameter);
        return holding === null ? [] : [holding];
      },
    );
  }

  /** Whether a member the type holds is read through the method, which is then one with the member. */
  isMemberReader(method: MethodNode): boolean {
    return this.indexedArtifactOf(method).memberReaders.has(method.id);
  }

  /** Whether the type is declared inside another type. */
  isNested(type: TypeNode): boolean {
    return this.indexedArtifactOf(type).isNested(type.id);
  }

  /** The roles the node declares; none for an excluded node, which declares nothing. */
  rolesOf<K extends NodeRole['kind']>(
    node: DeclarationNode,
    kind: K,
  ): readonly Extract<NodeRole, { kind: K }>[] {
    return this.isExcluded(node) ? NO_ROLES : this.markedRolesOf(node, kind);
  }

  /** The roles the code marks the node with, excluded or not. */
  markedRolesOf<K extends NodeRole['kind']>(
    node: DeclarationNode,
    kind: K,
  ): readonly Extract<NodeRole, { kind: K }>[] {
    const metadata = this.indexedArtifactOf(node).metadataOf.get(node.id);
    if (metadata === undefined) return NO_ROLES;
    return metadata.roles.filter(
      (role): role is Extract<NodeRole, { kind: K }> => role.kind === kind,
    );
  }

  definitionOf(node: DeclarationNode): string | null {
    return this.declaredBy(node)?.definition ?? null;
  }

  isExcluded(node: DeclarationNode): boolean {
    return this.exclusionCauseOf(node) !== null;
  }

  exclusionCauseOf(node: DeclarationNode): ExclusionCause | null {
    const known = this.exclusions.get(node);
    if (known !== undefined) return known;
    const cause = this.computeExclusionCause(node);
    this.exclusions.set(node, cause);
    return cause;
  }

  /** The types whose mark names the global namespace, which no exclusion reaches. */
  globalNamespaceExcluders(): TypeNode[] {
    return this.indexedArtifacts.flatMap((artifact) =>
      artifact.globalNamespaceExcluders.flatMap((id) => {
        const node = artifact.nodes.get(id);
        return node?.kind === 'type' ? [node] : [];
      }),
    );
  }

  /** The nested types whose mark names their namespace, which a nested type cannot exclude; none that another mark excludes. */
  nestedNamespaceExcluders(): TypeNode[] {
    return this.indexedArtifacts.flatMap((artifact) =>
      artifact.nestedNamespaceExcluders().flatMap((id) => {
        const node = artifact.nodes.get(id);
        return node?.kind === 'type' && !this.isExcluded(node) ? [node] : [];
      }),
    );
  }

  layerOf(node: DeclarationNode): Layer | null {
    return this.declaredBy(node)?.layer ?? null;
  }

  isSourceOfTruth(node: DeclarationNode): boolean {
    return this.declaredBy(node)?.sourceOfTruth ?? true;
  }

  artifactIdOf(node: DeclarationNode): NodeId {
    return this.indexedArtifactOf(node).id;
  }

  /** Whether the parameter of a method, or of a delegate's signature, is excluded. */
  isParameterExcluded(node: MethodNode | TypeNode, parameter: string): boolean {
    const metadata = this.indexedArtifactOf(node).metadataOf.get(node.id);
    return metadata?.excludedParameters?.includes(parameter) ?? false;
  }

  isReturnExcluded(node: MethodNode | TypeNode): boolean {
    const metadata = this.indexedArtifactOf(node).metadataOf.get(node.id);
    return metadata?.excludedReturn ?? false;
  }

  artifacts(): readonly CodeArtifact[] {
    return this.summaries;
  }

  typesOf(artifact: CodeArtifact): TypeNode[] {
    return this.indexedOf(artifact).file.nodes.filter(
      (node): node is TypeNode => node.kind === 'type',
    );
  }

  artifactOf(node: DeclarationNode): CodeArtifact {
    return this.indexedArtifactOf(node).summary;
  }

  withSourceDependenciesOf(artifact: CodeArtifact): readonly CodeArtifact[] {
    return this.indexedOf(artifact).lookupOrder.map(({ summary }) => summary);
  }

  private indexedOf(artifact: CodeArtifact): IndexedArtifact {
    const indexed = this.indexedBySummary.get(artifact);
    if (indexed === undefined) {
      throw new Error(`The artifact ${artifact.id} is not of this scan.`);
    }
    return indexed;
  }

  private indexedArtifactOf(node: DeclarationNode): IndexedArtifact {
    const artifact = this.artifactByNode.get(node);
    if (artifact === undefined) {
      throw new Error(`The node ${node.id} is not of this scan.`);
    }
    return artifact;
  }

  /** What the node declares; nothing for an excluded node. */
  private declaredBy(node: DeclarationNode): Metadata | undefined {
    if (this.isExcluded(node)) return undefined;
    return this.indexedArtifactOf(node).metadataOf.get(node.id);
  }

  private computeExclusionCause(node: DeclarationNode): ExclusionCause | null {
    const artifact = this.indexedArtifactOf(node);
    if (artifact.summary.excluded) return { kind: 'artifact' };
    if (node.kind === 'namespace') {
      const marker = artifact.namespaceExcluderOf(node.id);
      return marker === null ? null : { kind: 'namespace', marker };
    }
    if (artifact.excludes(node.id)) return { kind: 'own' };
    const parent = this.parentOf(node);
    const through = parent === null ? null : this.exclusionCauseOf(parent);
    if (parent?.kind !== 'type' || through === null) return through;
    return { kind: 'enclosing', type: parent };
  }

  private nodesOfKind<K extends DeclarationNode['kind']>(
    kind: K,
  ): Extract<DeclarationNode, { kind: K }>[] {
    return this.indexedArtifacts.flatMap((artifact) =>
      artifact.file.nodes.filter(
        (node): node is Extract<DeclarationNode, { kind: K }> =>
          node.kind === kind,
      ),
    );
  }
}

function holdingOf(
  declaredBy: DeclarationNode | undefined,
  parameter: string | null,
): Holding | null {
  if (declaredBy?.kind === 'property' || declaredBy?.kind === 'field') {
    return parameter === null ? { declaredBy, parameter } : null;
  }
  if (declaredBy?.kind !== 'method') return null;
  const held = declaredBy.signature.parameters.find(
    ({ name }) => name === parameter,
  );
  return held === undefined ? null : { declaredBy, parameter: held };
}

function lookupOrderOf(
  artifact: IndexedArtifact,
  byId: ReadonlyMap<NodeId, IndexedArtifact>,
): IndexedArtifact[] {
  const order: IndexedArtifact[] = [];
  const seen = new Set<NodeId>();
  const visit = (current: IndexedArtifact) => {
    if (seen.has(current.id)) return;
    seen.add(current.id);
    order.push(current);
    for (const dependency of current.sourceDependencies) {
      const next = byId.get(dependency);
      if (next !== undefined) visit(next);
    }
  };
  visit(artifact);
  return order;
}

export function namespaceName(id: NodeId): string | null {
  const name = id.slice(2);
  return name === '' ? null : name;
}

export function enclosingOf(code: CodeIndex, node: DeclarationNode): Enclosing {
  const types: TypeNode[] = [];
  for (
    let parent = code.parentOf(node);
    parent !== null;
    parent = code.parentOf(parent)
  ) {
    if (parent.kind === 'namespace') {
      return { types: types.reverse(), namespace: namespaceName(parent.id) };
    }
    if (parent.kind === 'type') types.push(parent);
  }
  return { types: types.reverse(), namespace: null };
}

export function withOverridden(
  code: CodeIndex,
  method: MethodNode,
): MethodNode[] {
  const result: MethodNode[] = [];
  const seen = new Set<MethodNode>();
  const queue = [method];
  for (
    let current = queue.shift();
    current !== undefined;
    current = queue.shift()
  ) {
    if (seen.has(current)) continue;
    seen.add(current);
    result.push(current);
    queue.push(...code.overriddenMembersOf(current));
  }
  return result;
}
