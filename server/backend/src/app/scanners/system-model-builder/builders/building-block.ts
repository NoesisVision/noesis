import { BuildingBlockId, ElementName } from '#backend/app/element-id';
import type {
  BuildingBlockKind,
  ScannedBuildingBlock,
} from '#backend/app/system-model/system-model';
import type {
  DeclarationNode,
  Role,
  TypeNode,
} from '../../code-parsers/code-model';
import {
  type CodeArtifact,
  type ExclusionCause,
  enclosingOf,
} from '../code/code-index';
import { TypeResolver } from '../queries/type-resolver';
import { moduleIdOf } from '../shared/module-id';
import { artifactLocation, locationOrUnknown } from '../shared/source-location';
import { BlockKinds } from './block-kinds';
import type { BuildContext } from './build-context';
import { definitionOf } from './definition';
import { ElementIndex, type Elements } from './elements';

export type BuildingBlocks = Elements<
  BuildingBlockId,
  ScannedBuildingBlock,
  TypeNode
> & {
  readonly typeResolver: TypeResolver;
  readonly kinds: BlockKinds;
};

interface Found {
  readonly id: BuildingBlockId;
  readonly type: TypeNode;
  readonly kind: BuildingBlockKind;
  readonly name: ElementName;
}

const BLOCK_TYPE_KINDS = new Set(['class', 'struct', 'interface', 'enum']);

export function buildingBlocksOf(context: BuildContext): BuildingBlocks {
  const index = new ElementIndex<BuildingBlockId, TypeNode>(
    context.code,
    context.diagnostics,
  );
  const found = find(index, context);
  const typeResolver = new TypeResolver(
    context.code,
    context.diagnostics,
    (node) => index.ofNode(node),
  );
  const records = found.map((block) => recordOf(block, context));
  return {
    ...index.withRecords(records),
    typeResolver,
    kinds: new BlockKinds(records),
  };
}

function find(
  index: ElementIndex<BuildingBlockId, TypeNode>,
  context: BuildContext,
): Found[] {
  const found: Found[] = [];
  const excluded = new ExcludedBlocks(context);
  for (const type of context.code.types()) {
    if (type.typeKind === 'delegate') reportMarkedDelegate(type, context);
    if (!BLOCK_TYPE_KINDS.has(type.typeKind)) continue;
    const [mark, ...more] = context.code.rolesOf(type, 'buildingBlock');
    if (mark === undefined) {
      excluded.note(type);
      continue;
    }
    if (more.length > 0) {
      context.diagnostics.info(
        `${type.id} carries ${more.length + 1} building block annotations; the first, ${mark.blockKind}, wins`,
        type,
      );
    }
    const block = foundOf(type, mark, context);
    if (block !== null && index.add(block.id, [type])) found.push(block);
  }
  excluded.reportArtifacts();
  return found;
}

/** Says which marked blocks an exclusion drops, and what excludes each. */
class ExcludedBlocks {
  private readonly context: BuildContext;
  private readonly ofArtifacts = new Map<CodeArtifact, number>();

  constructor(context: BuildContext) {
    this.context = context;
    for (const type of context.code.globalNamespaceExcluders()) {
      context.diagnostics.info(
        `${type.id} excludes the global namespace, which no exclusion reaches; ignored`,
        type,
      );
    }
    for (const type of context.code.nestedNamespaceExcluders()) {
      context.diagnostics.warning(
        `${type.id}: ExcludeFromScan(ApplyOnNamespace) on a nested type is ignored`,
        type,
      );
    }
  }

  note(type: TypeNode): void {
    const { code, diagnostics } = this.context;
    if (code.markedRolesOf(type, 'buildingBlock').length === 0) return;
    const cause = code.exclusionCauseOf(type);
    if (cause === null) return;
    if (cause.kind === 'artifact') {
      const artifact = code.artifactOf(type);
      this.ofArtifacts.set(artifact, (this.ofArtifacts.get(artifact) ?? 0) + 1);
      return;
    }
    diagnostics.info(`${type.id} ${reasonOf(cause)}; dropped`, type);
  }

  /** One line for an excluded artifact, however many blocks it marks. */
  reportArtifacts(): void {
    for (const [artifact, count] of this.ofArtifacts) {
      this.context.diagnostics.infoAt(
        `${artifact.id} is excluded from the scan; the ${count} building block${count === 1 ? '' : 's'} it marks ${count === 1 ? 'is' : 'are'} dropped`,
        artifactLocation(artifact.rootDirectory),
      );
    }
  }
}

function reportMarkedDelegate(delegate: TypeNode, context: BuildContext): void {
  if (context.code.rolesOf(delegate, 'buildingBlock').length === 0) return;
  context.diagnostics.info(
    `${delegate.id} is a delegate, which is no building block; dropped`,
    delegate,
  );
}

function reasonOf(
  cause: Exclude<ExclusionCause, { kind: 'artifact' }>,
): string {
  switch (cause.kind) {
    case 'own':
      return 'is marked excluded from the scan';
    case 'enclosing':
      return `is in ${cause.type.id}, which is excluded from the scan`;
    case 'namespace':
      return `is in a namespace ${cause.marker} excludes from the scan`;
  }
}

function foundOf(
  type: TypeNode,
  mark: Extract<Role, { kind: 'buildingBlock' }>,
  context: BuildContext,
): Found | null {
  const { types, namespace } = enclosingOf(context.code, type);
  const modulePath =
    namespace === null
      ? null
      : context.config.namespaces.modulePathOf(namespace);
  if (modulePath === null) {
    context.diagnostics.info(
      `${type.id} is in ${namespace === null ? 'the global namespace' : `namespace ${namespace}`}, which maps to no module; dropped`,
      type,
    );
    return null;
  }
  const codeName = [...types.map((t) => t.name), type.name].join(' ');
  const name = nameOf(mark.name, codeName, type, context);
  return {
    id: BuildingBlockId.within(moduleIdOf(modulePath), name),
    type,
    kind: mark.blockKind,
    name,
  };
}

function recordOf(
  { id, type, kind, name }: Found,
  context: BuildContext,
): ScannedBuildingBlock {
  return {
    id,
    name,
    type: kind,
    definition: definitionOf([type], context),
    source: locationOrUnknown(type),
  };
}

function nameOf(
  override: string | null,
  codeName: string,
  node: DeclarationNode,
  context: BuildContext,
): ElementName {
  if (override !== null) {
    const parsed = ElementName.safeParse(override);
    if (parsed.success) return parsed.data;
    context.diagnostics.info(
      `${node.id}: the name "${override}" is no element name (empty, or with '.' or '|'); the code's name is used`,
      node,
    );
  }
  return ElementName.parse(codeName);
}
