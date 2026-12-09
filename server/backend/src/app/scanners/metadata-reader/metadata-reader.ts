import type {
  Annotation,
  BuildingBlockRoleKind,
  CodeModelFile,
  DeclarationNode,
  Language,
  Metadata,
  NodeId,
  Role,
} from '../code-parsers/code-model';
import type { ParsedCode } from '../code-parsers/code-parser';
import { csharpLiterals } from './csharp-literals';
import { javaLiterals } from './java-literals';
import { NOESIS_DOTNET } from './noesis-dotnet-vocabulary';
import { NOESIS_JAVA } from './noesis-java-vocabulary';
import type { LiteralReader, Vocabulary } from './vocabulary';

interface LanguageAnnotations {
  readonly vocabulary: Vocabulary;
  readonly literal: LiteralReader;
}

const LANGUAGES: Partial<Record<Language, LanguageAnnotations>> = {
  csharp: { vocabulary: NOESIS_DOTNET, literal: csharpLiterals },
  java: { vocabulary: NOESIS_JAVA, literal: javaLiterals },
};

export function readMetadata(parsed: ParsedCode): ParsedCode {
  const language = LANGUAGES[parsed.manifest.language];
  if (language === undefined) return parsed;
  const metadataOf = metadataReaderOf(language);
  let read = false;
  const files = parsed.files.map((file): CodeModelFile => {
    if (file.metadata !== undefined) return file;
    read = true;
    const metadata: Metadata[] = [];
    for (const node of file.nodes) {
      if (node.annotations.length === 0) continue;
      const found = metadataOf(node);
      if (found !== null) metadata.push(found);
    }
    return { ...file, metadata };
  });
  return read ? { manifest: parsed.manifest, files } : parsed;
}

function metadataReaderOf({
  vocabulary,
  literal,
}: LanguageAnnotations): (node: DeclarationNode) => Metadata | null {
  const { buildingBlocks, behaviors, definition } = vocabulary;
  const blockKinds = new Map<NodeId, BuildingBlockRoleKind>(
    Object.entries(buildingBlocks.kinds),
  );

  const stringOf = (annotation: Annotation, name: string): string | null => {
    for (const argument of annotation.arguments) {
      if (argument.name !== name) continue;
      return argument.value.kind === 'literal'
        ? literal(argument.value.text)
        : null;
    }
    return null;
  };

  const rolesOf = ({ kind, annotations }: DeclarationNode): Role[] => {
    const roles: Role[] = [];
    if (kind === 'type') {
      for (const annotation of annotations) {
        const type = typeOf(annotation);
        const blockKind = type === null ? undefined : blockKinds.get(type);
        if (blockKind === undefined) continue;
        roles.push({
          kind: 'buildingBlock',
          blockKind,
          name: stringOf(annotation, buildingBlocks.name),
        });
      }
    }
    if (kind === 'method') {
      for (const type of behaviors.types) {
        const annotation = annotations.find((a) => typeOf(a) === type);
        if (annotation === undefined) continue;
        roles.push({
          kind: 'behavior',
          name:
            behaviors.name === null
              ? null
              : stringOf(annotation, behaviors.name),
        });
        break;
      }
    }
    return roles;
  };

  const definitionOf = ({ annotations }: DeclarationNode): string | null => {
    if (definition === null) return null;
    for (const annotation of annotations) {
      if (typeOf(annotation) !== definition.type) continue;
      const text = stringOf(annotation, definition.argument);
      if (text !== null) return text;
    }
    return null;
  };

  return (node) => {
    const roles = rolesOf(node);
    const text = definitionOf(node);
    return roles.length === 0 && text === null
      ? null
      : { node: node.id, roles, definition: text };
  };
}

function typeOf(annotation: Annotation): NodeId | null {
  return annotation.type.kind === 'named' ? annotation.type.type : null;
}
