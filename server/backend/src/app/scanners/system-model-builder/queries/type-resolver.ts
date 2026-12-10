import type { BuildingBlockId } from '#backend/app/element-id';
import {
  type Cardinality,
  PrimitiveId,
  type PrimitiveName,
  type TypeId,
} from '#backend/app/system-model/system-model';
import type {
  DeclarationNode,
  NodeId,
  TypeRef,
} from '../../code-parsers/code-model';
import type { CodeIndex } from '../code/code-index';
import type { Diagnostics } from '../shared/diagnostics';

export interface ResolvedType {
  readonly ref: TypeId;
  readonly cardinality: Cardinality;
}

interface Resolved {
  readonly ref: TypeId;
  readonly optional: boolean;
  readonly collections: number;
}

export function optionalOf(cardinality: Cardinality): Cardinality {
  return cardinality === '1' ? '0..1' : cardinality;
}

export type BuildingBlockOf = (type: DeclarationNode) => BuildingBlockId | null;

/**
 * What a type that is no element itself is looked through for the one it
 * names: any generic type, or only the collections and wrappers of the
 * platform.
 */
export type LookThrough = 'anyGeneric' | 'platformTypes';

export class TypeResolver {
  private readonly index: CodeIndex;
  private readonly diagnostics: Diagnostics;
  private readonly blockOf: BuildingBlockOf;
  private readonly nestedReported = new WeakSet<TypeRef>();

  constructor(
    index: CodeIndex,
    diagnostics: Diagnostics,
    blockOf: BuildingBlockOf,
  ) {
    this.index = index;
    this.diagnostics = diagnostics;
    this.blockOf = blockOf;
  }

  /** `subject` names the slot in the report of a type with no word in the model; null asks for no such report. */
  resolve(
    ref: TypeRef,
    at: DeclarationNode,
    subject: string | null,
    lookThrough: LookThrough = 'anyGeneric',
  ): ResolvedType | null {
    const resolving: Resolving = {
      from: at,
      visiting: new Set(),
      reason: null,
      lookThrough,
    };
    const resolved = this.resolveIn(ref, resolving);
    if (resolved === null && subject !== null && !this.standsForNoValue(ref)) {
      this.diagnostics.debug(
        `${at.id}: ${subject} ${resolving.reason ?? 'has no word in the system model'}; left out`,
        at,
      );
    }
    if (resolved === null) return null;
    // Once for a reference, however many slots are read off it.
    if (resolved.collections > 1 && !this.nestedReported.has(ref)) {
      this.nestedReported.add(ref);
      this.diagnostics.info(
        `${at.id}: a collection of collections is read as one collection of ${resolved.ref}`,
        at,
      );
    }
    return { ref: resolved.ref, cardinality: cardinalityOf(resolved) };
  }

  private resolveIn(ref: TypeRef, resolving: Resolving): Resolved | null {
    switch (ref.kind) {
      case 'primitive': {
        const platformType = this.index.platformTypeOf(ref.name);
        return platformType?.kind === 'primitive'
          ? single(primitiveRef(platformType.name), ref.nullable)
          : null;
      }
      case 'array':
        return collectionOf(this.resolveIn(ref.element, resolving));
      case 'typeParameter':
        return this.resolveTypeParameter(ref, resolving);
      case 'named':
        return this.resolveNamed(ref, resolving);
      default:
        return null;
    }
  }

  private resolveNamed(
    ref: Extract<TypeRef, { kind: 'named' }>,
    resolving: Resolving,
  ): Resolved | null {
    const platformType = this.index.platformTypeOf(ref.type);
    const [first] = ref.typeArguments;
    switch (platformType?.kind) {
      case 'wrapper':
        if (first === undefined) break;
        return withNullable(
          this.resolveIn(first, resolving),
          platformType.optional || ref.nullable,
        );
      case 'collection':
        if (first === undefined) break;
        return collectionOf(this.resolveIn(first, resolving));
      case 'dictionary':
        resolving.reason = `is a collection of key-value pairs (${ref.type}), which the system model cannot express`;
        return null;
      case 'primitive':
        return single(primitiveRef(platformType.name), ref.nullable);
      case 'nothing':
        return null;
      default:
        break;
    }
    const block = this.buildingBlockOf(resolving.from, ref.type);
    if (block !== null) return single(block, ref.nullable);
    return resolving.lookThrough === 'anyGeneric'
      ? this.lookThrough(ref, resolving)
      : null;
  }

  private buildingBlockOf(
    from: DeclarationNode,
    typeId: NodeId,
  ): BuildingBlockId | null {
    const declaration = this.index.resolve(typeId, from);
    if (declaration === null) return null;
    return this.blockOf(declaration);
  }

  private lookThrough(
    ref: Extract<TypeRef, { kind: 'named' }>,
    resolving: Resolving,
  ): Resolved | null {
    return onlyOne(
      ref.typeArguments.map((argument) => this.resolveIn(argument, resolving)),
      ref.nullable,
    );
  }

  private resolveTypeParameter(
    ref: Extract<TypeRef, { kind: 'typeParameter' }>,
    resolving: Resolving,
  ): Resolved | null {
    const key = `${ref.owner}#${ref.ordinal}`;
    if (resolving.visiting.has(key)) return null;
    const owner = this.index.resolve(ref.owner, resolving.from);
    if (owner === null || owner.kind === 'namespace') return null;
    const parameter =
      owner.kind === 'type' || owner.kind === 'method'
        ? owner.typeParameters.find((p) => p.ordinal === ref.ordinal)
        : undefined;
    if (parameter === undefined) return null;
    const inOwner: Resolving = { ...resolving, from: owner };
    resolving.visiting.add(key);
    const resolved = parameter.constraints.map((constraint) =>
      constraint.kind === 'type'
        ? this.resolveIn(constraint.type, inOwner)
        : null,
    );
    resolving.visiting.delete(key);
    resolving.reason ??= inOwner.reason;
    return onlyOne(resolved, ref.nullable);
  }

  private standsForNoValue(ref: TypeRef): boolean {
    if (ref.kind === 'void' || ref.kind === 'dynamic') return true;
    if (ref.kind !== 'named' && ref.kind !== 'primitive') return false;
    const key = ref.kind === 'named' ? ref.type : ref.name;
    return this.index.platformTypeOf(key)?.kind === 'nothing';
  }
}

interface Resolving {
  readonly from: DeclarationNode;
  readonly visiting: Set<string>;
  readonly lookThrough: LookThrough;
  reason: string | null;
}

function onlyOne(
  candidates: readonly (Resolved | null)[],
  nullable: boolean,
): Resolved | null {
  const resolved = candidates.filter((c) => c !== null);
  const [only] = resolved;
  return resolved.length === 1 && only !== undefined
    ? withNullable(only, nullable)
    : null;
}

function single(ref: TypeId, optional: boolean): Resolved {
  return { ref, optional, collections: 0 };
}

function withNullable(
  resolved: Resolved | null,
  nullable: boolean,
): Resolved | null {
  return resolved === null
    ? null
    : { ...resolved, optional: resolved.optional || nullable };
}

function collectionOf(element: Resolved | null): Resolved | null {
  return element === null
    ? null
    : { ...element, collections: element.collections + 1 };
}

function cardinalityOf({ optional, collections }: Resolved): Cardinality {
  if (collections > 0) return '*';
  return optional ? '0..1' : '1';
}

function primitiveRef(name: PrimitiveName): PrimitiveId {
  return PrimitiveId.parse(`primitive|${name}`);
}
