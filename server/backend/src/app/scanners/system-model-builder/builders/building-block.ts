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
import { enclosingOf } from '../code/code-index';
import { TypeResolver } from '../queries/type-resolver';
import { moduleIdOf } from '../shared/module-id';
import { locationOrUnknown } from '../shared/source-location';
import type { BuildContext } from './build-context';
import { definitionOf } from './definition';
import { ElementIndex, type Elements } from './elements';

export type BuildingBlocks = Elements<
  BuildingBlockId,
  ScannedBuildingBlock,
  TypeNode
> & {
  readonly typeResolver: TypeResolver;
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
  return {
    ...index.withRecords(found.map((block) => recordOf(block, context))),
    typeResolver,
  };
}

function find(
  index: ElementIndex<BuildingBlockId, TypeNode>,
  context: BuildContext,
): Found[] {
  const found: Found[] = [];
  for (const type of context.code.types()) {
    if (!BLOCK_TYPE_KINDS.has(type.typeKind)) continue;
    const [mark, ...more] = context.code.rolesOf(type, 'buildingBlock');
    if (mark === undefined) continue;
    if (more.length > 0) {
      context.diagnostics.info(
        `${type.id} carries ${more.length + 1} building block annotations; the first, ${mark.blockKind}, wins`,
        type,
      );
    }
    const block = foundOf(type, mark, context);
    if (block !== null && index.add(block.id, [type])) found.push(block);
  }
  return found;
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
