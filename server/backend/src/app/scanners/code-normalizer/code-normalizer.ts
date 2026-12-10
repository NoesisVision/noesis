import type {
  CodeModelFile,
  DeclarationNode,
  Edge,
  Language,
  NodeId,
  ParseManifest,
  PlatformType,
  TypeNode,
} from '../code-parsers/code-model';
import type { ParsedCode } from '../code-parsers/code-parser';
import { heldCapturedParameters } from './csharp-holding';
import {
  allHeld,
  heldBackingFoldedIntoProperties,
  heldFields,
  type HoldingIdiom,
  heldProperties,
} from './holding-idiom';
import { beanGetters, fluentGetters, recordAccessors } from './java-getters';
import { sameHeldType } from './member-fold';
import { DOTNET_PLATFORM_TYPES, JVM_PLATFORM_TYPES } from './platform-types';
import { allReaders, noReaders, type ReaderIdiom } from './reader-idiom';

type DerivedEdge = Extract<Edge, { kind: 'EXPOSES_STATE' | 'HOLDS' }>;

type EdgesOf = (
  type: TypeNode,
  members: readonly DeclarationNode[],
) => DerivedEdge[];

/**
 * What a type holds, the members both its state and its collaborators are
 * read from, and which method reads a held member, so that the two are one.
 */
interface Idioms {
  readonly holding: HoldingIdiom;
  readonly readers: ReaderIdiom;
}

interface NormalizedLanguage {
  readonly platformTypes: readonly PlatformType[];
  /** The idioms, by what the platform types of the scan are: the manifest's, with the language's own. */
  readonly idioms: (platformTypes: readonly PlatformType[]) => Idioms;
}

const LANGUAGES: Partial<Record<Language, NormalizedLanguage>> = {
  csharp: {
    platformTypes: DOTNET_PLATFORM_TYPES,
    idioms: (platformTypes) => ({
      holding: heldBackingFoldedIntoProperties(
        allHeld(heldFields(), heldProperties(), heldCapturedParameters()),
        sameHeldType(platformTypes),
      ),
      readers: noReaders(),
    }),
  },
  java: {
    platformTypes: JVM_PLATFORM_TYPES,
    idioms: (platformTypes) => {
      const sameType = sameHeldType(platformTypes);
      return {
        holding: heldFields(),
        readers: allReaders(
          recordAccessors(),
          beanGetters(sameType),
          fluentGetters(sameType),
        ),
      };
    },
  },
};

export function normalizeCode(parsed: ParsedCode): ParsedCode {
  const language = LANGUAGES[parsed.manifest.language];
  if (language === undefined) return parsed;
  const manifest = withPlatformTypes(parsed.manifest, language.platformTypes);
  const idioms = language.idioms(manifest.platformTypes ?? []);
  return {
    manifest,
    files: parsed.files.map((file) => withDerivedEdges(file, idioms)),
  };
}

function withPlatformTypes(
  manifest: ParseManifest,
  platformTypes: readonly PlatformType[],
): ParseManifest {
  const written = manifest.platformTypes ?? [];
  const known = new Set(written.map(({ type }) => type));
  const added = platformTypes.filter(({ type }) => !known.has(type));
  if (added.length === 0) return manifest;
  return {
    ...manifest,
    platformTypes: [...written, ...added].sort((a, b) =>
      a.type < b.type ? -1 : a.type > b.type ? 1 : 0,
    ),
  };
}

function withDerivedEdges(
  file: CodeModelFile,
  { holding, readers }: Idioms,
): CodeModelFile {
  const structure = FileStructure.of(file);
  const added = [
    ...structure.takeUnwritten((type, members) =>
      readers(type, members).map(({ member, reader }) => ({
        kind: 'EXPOSES_STATE',
        from: type.id,
        to: member.id,
        through: reader.id,
      })),
    ),
    ...structure.takeUnwritten((type, members) =>
      holding(type, members, structure.ownReadsOf).map(
        ({ member, parameter }) => ({
          kind: 'HOLDS',
          from: type.id,
          to: member.id,
          parameter,
        }),
      ),
    ),
  ];
  return added.length === 0
    ? file
    : { ...file, edges: [...file.edges, ...added] };
}

const NOTHING: ReadonlySet<NodeId> = new Set();

class FileStructure {
  private readonly types: readonly TypeNode[];
  private readonly membersOf = new Map<NodeId, DeclarationNode[]>();
  private readonly ownReads = new Map<NodeId, Set<NodeId>>();
  private readonly written = new Set<string>();

  private constructor(file: CodeModelFile) {
    this.types = file.nodes.filter((node) => node.kind === 'type');
    const nodes = new Map<NodeId, DeclarationNode>();
    for (const node of file.nodes) nodes.set(node.id, node);
    for (const edge of file.edges) {
      if (edge.kind === 'CONTAINS') {
        const member = nodes.get(edge.to);
        if (member !== undefined) this.addMember(edge.from, member);
      } else if (edge.kind === 'ACCESSES') {
        if (isOwnRead(edge)) this.addOwnRead(edge.from, edge.to);
      } else if (edge.kind === 'EXPOSES_STATE' || edge.kind === 'HOLDS') {
        this.written.add(keyOf(edge));
      }
    }
  }

  static of(file: CodeModelFile): FileStructure {
    return new FileStructure(file);
  }

  readonly ownReadsOf = (member: DeclarationNode): ReadonlySet<NodeId> =>
    this.ownReads.get(member.id) ?? NOTHING;

  /** The edges of every type that the file does not hold yet; each is taken once. */
  takeUnwritten(edgesOf: EdgesOf): DerivedEdge[] {
    const added: DerivedEdge[] = [];
    for (const type of this.types) {
      const members = this.membersOf.get(type.id);
      if (members === undefined) continue;
      for (const edge of edgesOf(type, members)) {
        const key = keyOf(edge);
        if (this.written.has(key)) continue;
        this.written.add(key);
        added.push(edge);
      }
    }
    return added;
  }

  private addMember(type: NodeId, member: DeclarationNode): void {
    const members = this.membersOf.get(type);
    if (members === undefined) this.membersOf.set(type, [member]);
    else members.push(member);
  }

  private addOwnRead(from: NodeId, to: NodeId): void {
    const read = this.ownReads.get(from);
    if (read === undefined) this.ownReads.set(from, new Set([to]));
    else read.add(to);
  }
}

/** A read of a member of the reader's own object or type, not of another object's. */
function isOwnRead(edge: Extract<Edge, { kind: 'ACCESSES' }>): boolean {
  return (
    edge.access !== 'write' &&
    (edge.receiver === 'this' || edge.receiver === 'type')
  );
}

function keyOf(edge: DerivedEdge): string {
  const detail = edge.kind === 'HOLDS' ? edge.parameter : edge.through;
  return `${edge.kind}\n${edge.from}\n${edge.to}\n${detail ?? ''}`;
}
