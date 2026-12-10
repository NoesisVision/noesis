import type {
  DeclarationNode,
  FieldNode,
  MethodNode,
  NodeId,
  PropertyNode,
  TypeNode,
  TypeRef,
} from '../code-parsers/code-model';
import { foldedName, type SameType } from './member-fold';

interface Holding {
  readonly member: PropertyNode | FieldNode | MethodNode;
  readonly parameter: string | null;
}

/** The members a member reads off its own object or type. */
type OwnReadsOf = (member: DeclarationNode) => ReadonlySet<NodeId>;

export type HoldingIdiom = (
  type: TypeNode,
  members: readonly DeclarationNode[],
  ownReadsOf: OwnReadsOf,
) => Holding[];

export function allHeld(...idioms: readonly HoldingIdiom[]): HoldingIdiom {
  return (type, members, ownReadsOf) =>
    idioms.flatMap((idiom) => idiom(type, members, ownReadsOf));
}

export function heldFields(): HoldingIdiom {
  return (_type, members) =>
    members.flatMap((member) =>
      member.kind === 'field' ? [{ member, parameter: null }] : [],
    );
}

export function heldProperties(): HoldingIdiom {
  return (_type, members) =>
    members.flatMap((member) =>
      member.kind === 'property' ? [{ member, parameter: null }] : [],
    );
}

/**
 * A property and what it exposes are held once, through the property: a
 * field or a captured parameter of its type whose name is the property's up
 * to convention, and a field of its type and staticness that it reads.
 * `sameType` says when two types are one.
 */
export function heldBackingFoldedIntoProperties(
  idiom: HoldingIdiom,
  sameType: SameType,
): HoldingIdiom {
  return (type, members, ownReadsOf) => {
    const held = idiom(type, members, ownReadsOf);
    const properties = new BackedProperties(
      held.flatMap(({ member }) => (canBack(member) ? [member] : [])),
      ownReadsOf,
      sameType,
    );
    return held.filter((holding) => !properties.back(holding));
  };
}

class BackedProperties {
  private readonly properties: readonly PropertyNode[];
  private readonly byFoldedName = new Map<string, PropertyNode[]>();
  private readonly ownReadsOf: OwnReadsOf;
  private readonly sameType: SameType;

  constructor(
    properties: readonly PropertyNode[],
    ownReadsOf: OwnReadsOf,
    sameType: SameType,
  ) {
    this.properties = properties;
    this.ownReadsOf = ownReadsOf;
    this.sameType = sameType;
    for (const property of properties) {
      const name = foldedName(property.name);
      const named = this.byFoldedName.get(name);
      if (named === undefined) this.byFoldedName.set(name, [property]);
      else named.push(property);
    }
  }

  back({ member, parameter }: Holding): boolean {
    if (member.kind === 'field') {
      return this.exposeByName(member.name, member.type) || this.read(member);
    }
    if (member.kind !== 'method') return false;
    const captured = member.signature.parameters.find(
      ({ name }) => name === parameter,
    );
    return (
      captured !== undefined && this.exposeByName(captured.name, captured.type)
    );
  }

  private exposeByName(name: string, type: TypeRef): boolean {
    const named = this.byFoldedName.get(foldedName(name)) ?? [];
    return named.some((property) => this.sameType(property.type, type));
  }

  private read(field: FieldNode): boolean {
    return this.properties.some(
      (property) =>
        this.ownReadsOf(property).has(field.id) &&
        this.sameType(field.type, property.type) &&
        isStatic(field) === isStatic(property),
    );
  }
}

/** Whether the member is a property that can stand for a value it keeps: not a generated one, an event or an indexer. */
function canBack(member: Holding['member']): member is PropertyNode {
  return (
    member.kind === 'property' &&
    member.origin !== 'generated' &&
    member.parameters.length === 0 &&
    !member.accessors.some((a) => a === 'add' || a === 'remove')
  );
}

function isStatic(member: FieldNode | PropertyNode): boolean {
  return member.modifiers.includes('static');
}
