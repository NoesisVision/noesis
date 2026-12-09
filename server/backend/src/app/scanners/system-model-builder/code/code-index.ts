import type {
  CodeModelFile,
  DeclarationNode,
  FieldNode,
  Metadata,
  MethodNode,
  NamespaceNode,
  NodeId,
  ParseManifest,
  PropertyNode,
  Role,
  SourceSpan,
  PlatformType,
  TypeNode,
  TypeRef,
} from '../../code-parsers/code-model';

export interface Invocation {
  readonly target: MethodNode | null;
  readonly site: SourceSpan;
}

export interface ExposedState {
  readonly declaredBy: PropertyNode | FieldNode;
  readonly readBy: MethodNode | null;
}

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
  readonly exposedStateOf = new Map<
    NodeId,
    { to: NodeId; through: NodeId | null }[]
  >();
  readonly stateReaders = new Set<NodeId>();
  readonly metadataOf = new Map<NodeId, Metadata>();
  readonly sourceDependencies: readonly NodeId[];
  lookupOrder: readonly IndexedArtifact[] = [this];

  constructor(file: CodeModelFile) {
    this.id = file.artifact.id;
    this.file = file;
    for (const node of file.nodes) this.nodes.set(node.id, node);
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
          push(this.exposedStateOf, edge.from, {
            to: edge.to,
            through: edge.through,
          });
          if (edge.through !== null) this.stateReaders.add(edge.through);
          break;
        default:
          break;
      }
    }
    for (const metadata of file.metadata ?? []) {
      this.metadataOf.set(metadata.node, metadata);
    }
    this.sourceDependencies = file.artifact.dependencies
      .filter((dependency) => dependency.kind === 'source')
      .map((dependency) => dependency.id);
  }
}

const NO_ROLES: readonly never[] = [];

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list === undefined) map.set(key, [value]);
  else list.push(value);
}

export class CodeIndex {
  private readonly artifacts: readonly IndexedArtifact[];
  private readonly artifactByNode = new Map<DeclarationNode, IndexedArtifact>();
  private readonly platformTypes = new Map<string, PlatformType>();

  constructor(manifest: ParseManifest, files: readonly CodeModelFile[]) {
    const byId = new Map(
      files.map((file) => [file.artifact.id, new IndexedArtifact(file)]),
    );
    this.artifacts = manifest.artifacts.flatMap(({ id }) => {
      const artifact = byId.get(id);
      return artifact === undefined ? [] : [artifact];
    });
    for (const platformType of manifest.platformTypes ?? []) {
      this.platformTypes.set(platformType.type, platformType);
    }
    for (const artifact of this.artifacts) {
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
    const artifact = this.artifactOf(node);
    const parent = artifact.parentOf.get(node.id);
    return parent === undefined ? null : (artifact.nodes.get(parent) ?? null);
  }

  membersOf(type: TypeNode): DeclarationNode[] {
    const artifact = this.artifactOf(type);
    return (artifact.childrenOf.get(type.id) ?? []).flatMap((id) => {
      const member = artifact.nodes.get(id);
      return member === undefined ? [] : [member];
    });
  }

  supertypesOf(type: TypeNode): readonly TypeRef[] {
    return this.artifactOf(type).supertypesOf.get(type.id) ?? [];
  }

  resolve(id: NodeId, from: DeclarationNode): DeclarationNode | null {
    for (const artifact of this.artifactOf(from).lookupOrder) {
      const node = artifact.nodes.get(id);
      if (node !== undefined) return node;
    }
    return null;
  }

  overriddenMembersOf(method: MethodNode): MethodNode[] {
    const ids = this.artifactOf(method).overriddenMembersOf.get(method.id);
    return (ids ?? []).flatMap((id) => {
      const member = this.resolve(id, method);
      return member?.kind === 'method' ? [member] : [];
    });
  }

  invocationsOf(method: MethodNode): Invocation[] {
    const calls = this.artifactOf(method).invocationsOf.get(method.id);
    return (calls ?? []).map(({ to, site }) => {
      const target = this.resolve(to, method);
      return { target: target?.kind === 'method' ? target : null, site };
    });
  }

  platformTypeOf(type: string): PlatformType | null {
    return this.platformTypes.get(type) ?? null;
  }

  exposedStateOf(type: TypeNode): ExposedState[] {
    const artifact = this.artifactOf(type);
    return (artifact.exposedStateOf.get(type.id) ?? []).flatMap(
      ({ to, through }) => {
        const declaredBy = artifact.nodes.get(to);
        if (declaredBy?.kind !== 'property' && declaredBy?.kind !== 'field') {
          return [];
        }
        const reader = through === null ? null : artifact.nodes.get(through);
        return [
          { declaredBy, readBy: reader?.kind === 'method' ? reader : null },
        ];
      },
    );
  }

  isStateReader(method: MethodNode): boolean {
    return this.artifactOf(method).stateReaders.has(method.id);
  }

  rolesOf<K extends Role['kind']>(
    node: DeclarationNode,
    kind: K,
  ): readonly Extract<Role, { kind: K }>[] {
    const metadata = this.artifactOf(node).metadataOf.get(node.id);
    if (metadata === undefined) return NO_ROLES;
    return metadata.roles.filter(
      (role): role is Extract<Role, { kind: K }> => role.kind === kind,
    );
  }

  definitionOf(node: DeclarationNode): string | null {
    return this.artifactOf(node).metadataOf.get(node.id)?.definition ?? null;
  }

  artifactIdOf(node: DeclarationNode): NodeId {
    return this.artifactOf(node).id;
  }

  private artifactOf(node: DeclarationNode): IndexedArtifact {
    const artifact = this.artifactByNode.get(node);
    if (artifact === undefined) {
      throw new Error(`The node ${node.id} is not of this scan.`);
    }
    return artifact;
  }

  private nodesOfKind<K extends DeclarationNode['kind']>(
    kind: K,
  ): Extract<DeclarationNode, { kind: K }>[] {
    return this.artifacts.flatMap((artifact) =>
      artifact.file.nodes.filter(
        (node): node is Extract<DeclarationNode, { kind: K }> =>
          node.kind === kind,
      ),
    );
  }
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
