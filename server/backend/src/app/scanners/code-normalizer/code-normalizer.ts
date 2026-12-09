import type {
  CodeModelFile,
  DeclarationNode,
  Edge,
  Language,
  NodeId,
  ParseManifest,
  PlatformType,
} from '../code-parsers/code-model';
import type { ParsedCode } from '../code-parsers/code-parser';
import { beanGetters, fluentGetters, recordComponents } from './java-state';
import { DOTNET_PLATFORM_TYPES, JVM_PLATFORM_TYPES } from './platform-types';
import {
  all,
  backingFieldsFoldedIntoProperties,
  publicFields,
  publicProperties,
  type StateIdiom,
} from './state-idiom';

type ExposesState = Extract<Edge, { kind: 'EXPOSES_STATE' }>;

interface LanguageIdioms {
  readonly state: StateIdiom;
  readonly platformTypes: readonly PlatformType[];
}

const LANGUAGES: Partial<Record<Language, LanguageIdioms>> = {
  csharp: {
    state: backingFieldsFoldedIntoProperties(
      all(publicProperties(), publicFields()),
    ),
    platformTypes: DOTNET_PLATFORM_TYPES,
  },
  java: {
    state: all(
      publicFields(),
      recordComponents(),
      beanGetters(),
      fluentGetters(),
    ),
    platformTypes: JVM_PLATFORM_TYPES,
  },
};

export function normalizeCode(parsed: ParsedCode): ParsedCode {
  const language = LANGUAGES[parsed.manifest.language];
  if (language === undefined) return parsed;
  return {
    manifest: withPlatformTypes(parsed.manifest, language.platformTypes),
    files: parsed.files.map((file) => withExposedState(file, language.state)),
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

function withExposedState(
  file: CodeModelFile,
  idiom: StateIdiom,
): CodeModelFile {
  const nodes = new Map<NodeId, DeclarationNode>();
  for (const node of file.nodes) nodes.set(node.id, node);
  const membersOf = new Map<NodeId, DeclarationNode[]>();
  const written = new Set<string>();
  for (const edge of file.edges) {
    if (edge.kind === 'CONTAINS') {
      const member = nodes.get(edge.to);
      if (member === undefined) continue;
      const members = membersOf.get(edge.from);
      if (members === undefined) membersOf.set(edge.from, [member]);
      else members.push(member);
    } else if (edge.kind === 'EXPOSES_STATE') {
      written.add(keyOf(edge));
    }
  }
  const added: ExposesState[] = [];
  for (const type of file.nodes) {
    if (type.kind !== 'type') continue;
    const members = membersOf.get(type.id);
    if (members === undefined) continue;
    for (const { member, reader } of idiom(type, members)) {
      const edge: ExposesState = {
        kind: 'EXPOSES_STATE',
        from: type.id,
        to: member.id,
        through: reader?.id ?? null,
      };
      const key = keyOf(edge);
      if (written.has(key)) continue;
      written.add(key);
      added.push(edge);
    }
  }
  return added.length === 0
    ? file
    : { ...file, edges: [...file.edges, ...added] };
}

function keyOf({ from, to, through }: ExposesState): string {
  return `${from}\n${to}\n${through ?? ''}`;
}
