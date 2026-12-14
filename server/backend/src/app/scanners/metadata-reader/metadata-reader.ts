import type {
  Annotation,
  ArtifactNode,
  ArtifactRole,
  BuildingBlockRoleKind,
  CodeModelFile,
  DeclarationNode,
  Language,
  Metadata,
  MetadataScope,
  NodeId,
  NodeRole,
  Parameter,
  Role,
  Signature,
} from '../code-parsers/code-model';
import type { ParsedCode } from '../code-parsers/code-parser';
import { csharpLiterals } from './csharp-literals';
import { csharpPositionalMembers } from './csharp-positional';
import { javaLiterals } from './java-literals';
import { NOESIS_DOTNET } from './noesis-dotnet-vocabulary';
import { NOESIS_JAVA } from './noesis-java-vocabulary';
import type { LiteralReader, ParameterMembers, Vocabulary } from './vocabulary';

interface LanguageAnnotations {
  readonly vocabulary: Vocabulary;
  readonly literal: LiteralReader;
  readonly parameterMembers?: ParameterMembers;
}

const LANGUAGES: Partial<Record<Language, LanguageAnnotations>> = {
  csharp: {
    vocabulary: NOESIS_DOTNET,
    literal: csharpLiterals,
    parameterMembers: csharpPositionalMembers,
  },
  java: { vocabulary: NOESIS_JAVA, literal: javaLiterals },
};

type Marks = Pick<
  Metadata,
  | 'excluded'
  | 'excludedParameters'
  | 'excludedReturn'
  | 'layer'
  | 'sourceOfTruth'
>;

export function readMetadata(parsed: ParsedCode): ParsedCode {
  const language = LANGUAGES[parsed.manifest.language];
  if (language === undefined) return parsed;
  const reader = MetadataReader.of(language);
  let read = false;
  const files = parsed.files.map((file): CodeModelFile => {
    if (file.metadata !== undefined) return file;
    read = true;
    const metadata: Metadata[] = [];
    const ofArtifact = reader.ofArtifact(file.artifact);
    if (ofArtifact !== null) metadata.push(ofArtifact);
    const parameterOf = language.parameterMembers?.(file);
    for (const node of file.nodes) {
      const found = reader.ofNode(node, parameterOf?.get(node.id) ?? null);
      if (found !== null) metadata.push(found);
    }
    return { ...file, metadata };
  });
  return read ? { manifest: parsed.manifest, files } : parsed;
}

class MetadataReader {
  private readonly vocabulary: Vocabulary;
  private readonly literal: LiteralReader;
  private readonly blockKinds: ReadonlyMap<NodeId, BuildingBlockRoleKind>;

  private constructor(vocabulary: Vocabulary, literal: LiteralReader) {
    this.vocabulary = vocabulary;
    this.literal = literal;
    this.blockKinds = new Map(Object.entries(vocabulary.buildingBlocks.kinds));
  }

  static of({ vocabulary, literal }: LanguageAnnotations): MetadataReader {
    return new MetadataReader(vocabulary, literal);
  }

  ofArtifact(artifact: ArtifactNode): Metadata | null {
    return entryOf(artifact.id, this.artifactRolesOf(artifact), null, {
      ...this.exclusionOf(artifact.annotations, 'self'),
      ...this.layerOf(artifact.annotations, 'self'),
    });
  }

  /** `writtenAs` is the parameter the language writes the node as, when it does. */
  ofNode(node: DeclarationNode, writtenAs: Parameter | null): Metadata | null {
    return entryOf(
      node.id,
      [...this.buildingBlockRolesOf(node), ...this.behaviorRolesOf(node)],
      this.definitionOf(node),
      this.marksOf(node, writtenAs),
    );
  }

  private buildingBlockRolesOf(node: DeclarationNode): NodeRole[] {
    if (node.kind !== 'type') return [];
    const { name } = this.vocabulary.buildingBlocks;
    const roles: NodeRole[] = [];
    for (const annotation of node.annotations) {
      const type = typeOf(annotation);
      const blockKind = type === null ? undefined : this.blockKinds.get(type);
      if (blockKind === undefined) continue;
      roles.push({
        kind: 'buildingBlock',
        blockKind,
        name: this.stringOf(annotation, name),
      });
    }
    return roles;
  }

  private behaviorRolesOf(node: DeclarationNode): NodeRole[] {
    if (!canBeBehavior(node)) return [];
    const { types, name } = this.vocabulary.behaviors;
    for (const type of types) {
      const annotation = annotationOf(node.annotations, type);
      if (annotation === undefined) continue;
      return [
        {
          kind: 'behavior',
          name: name === null ? null : this.stringOf(annotation, name),
        },
      ];
    }
    return [];
  }

  private artifactRolesOf({ annotations }: ArtifactNode): ArtifactRole[] {
    const roles: ArtifactRole[] = [];
    for (const kind of ['library', 'deployableUnit'] as const) {
      const named = this.vocabulary.artifacts[kind];
      if (named === null) continue;
      const annotation = annotationOf(annotations, named.type);
      if (annotation === undefined) continue;
      roles.push({ kind, name: this.stringOf(annotation, named.argument) });
    }
    return roles;
  }

  private definitionOf({ annotations }: DeclarationNode): string | null {
    const { definition } = this.vocabulary;
    if (definition === null) return null;
    for (const annotation of annotations) {
      if (typeOf(annotation) !== definition.type) continue;
      const text = this.stringOf(annotation, definition.argument);
      if (text !== null) return text;
    }
    return null;
  }

  private marksOf(node: DeclarationNode, writtenAs: Parameter | null): Marks {
    const { annotations } = node;
    switch (node.kind) {
      case 'type':
        return {
          ...this.exclusionOf(annotations, 'namespace'),
          ...this.layerOf(annotations, 'namespace'),
          ...this.sourceOfTruthOf(annotations),
          ...(node.delegateSignature === null
            ? {}
            : this.excludedOfSignature(node.delegateSignature)),
        };
      case 'method':
        return {
          ...this.exclusionOf(annotations, 'self'),
          ...this.excludedOfSignature(node.signature),
        };
      case 'property':
      case 'field':
        return {
          ...this.exclusionOf(
            [...annotations, ...(writtenAs?.annotations ?? [])],
            'self',
          ),
          ...this.sourceOfTruthOf(annotations),
        };
      default:
        return {};
    }
  }

  private exclusionOf(
    annotations: readonly Annotation[],
    widest: MetadataScope,
  ): Marks {
    const { exclusion } = this.vocabulary;
    if (exclusion === null) return {};
    const annotation = annotationOf(annotations, exclusion.type);
    if (annotation === undefined) return {};
    return {
      excluded: scopeOf(annotation, exclusion.applyOnNamespace, widest),
    };
  }

  private excludedOfSignature(signature: Signature): Marks {
    const { exclusion } = this.vocabulary;
    if (exclusion === null) return {};
    const isExcluded = (annotations: readonly Annotation[]) =>
      annotationOf(annotations, exclusion.type) !== undefined;
    const names = signature.parameters
      .filter((parameter) => isExcluded(parameter.annotations))
      .map((parameter) => parameter.name);
    return {
      ...(names.length === 0 ? {} : { excludedParameters: names }),
      ...(isExcluded(signature.returnAnnotations)
        ? { excludedReturn: true }
        : {}),
    };
  }

  private layerOf(
    annotations: readonly Annotation[],
    widest: MetadataScope,
  ): Marks {
    const { layer } = this.vocabulary;
    if (layer === null) return {};
    for (const annotation of annotations) {
      if (typeOf(annotation) !== layer.type) continue;
      const name = this.stringOf(annotation, layer.name);
      if (name === null || name.trim() === '') continue;
      const scope = scopeOf(annotation, layer.applyOnNamespace, widest);
      return { layer: { name, scope } };
    }
    return {};
  }

  private sourceOfTruthOf(annotations: readonly Annotation[]): Marks {
    const { notSourceOfTruth } = this.vocabulary;
    if (notSourceOfTruth === null) return {};
    return annotationOf(annotations, notSourceOfTruth) === undefined
      ? {}
      : { sourceOfTruth: false };
  }

  private stringOf(annotation: Annotation, name: string): string | null {
    for (const argument of annotation.arguments) {
      if (argument.name !== name) continue;
      return argument.value.kind === 'literal'
        ? this.literal(argument.value.text)
        : null;
    }
    return null;
  }
}

function entryOf(
  node: NodeId,
  roles: Role[],
  definition: string | null,
  marks: Marks,
): Metadata | null {
  const nothingRead =
    roles.length === 0 &&
    definition === null &&
    Object.keys(marks).length === 0;
  return nothingRead ? null : { node, roles, definition, ...marks };
}

function canBeBehavior(node: DeclarationNode): boolean {
  return (
    node.kind === 'method' ||
    (node.kind === 'type' && node.typeKind === 'delegate')
  );
}

function scopeOf(
  annotation: Annotation,
  applyOnNamespace: string,
  widest: MetadataScope,
): MetadataScope {
  return widest === 'namespace' && isSet(annotation, applyOnNamespace)
    ? 'namespace'
    : 'self';
}

function isSet(annotation: Annotation, name: string): boolean {
  const argument = annotation.arguments.find((a) => a.name === name);
  return (
    argument?.value.kind === 'literal' && argument.value.text.trim() === 'true'
  );
}

function annotationOf(
  annotations: readonly Annotation[],
  type: NodeId,
): Annotation | undefined {
  return annotations.find((annotation) => typeOf(annotation) === type);
}

function typeOf(annotation: Annotation): NodeId | null {
  return annotation.type.kind === 'named' ? annotation.type.type : null;
}
