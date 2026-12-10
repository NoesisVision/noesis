import type {
  DeclarationNode,
  FieldNode,
  MethodNode,
  TypeRef,
} from '../code-parsers/code-model';
import type { SameType } from './member-fold';
import type { ReaderIdiom } from './reader-idiom';

const BOOLEAN_BOX = 'T:java.lang.Boolean';

export function recordAccessors(): ReaderIdiom {
  return (_type, members) =>
    members.flatMap((member) => {
      if (!isRecordComponent(member) || member.kind !== 'field') return [];
      const accessor = members.find(
        (m): m is MethodNode =>
          m.kind === 'method' &&
          m.name === member.name &&
          m.signature.parameters.length === 0,
      );
      return accessor === undefined ? [] : [{ member, reader: accessor }];
    });
}

export function beanGetters(sameType: SameType): ReaderIdiom {
  return fieldsReadBy(sameType, (field) => {
    const capitalised =
      field.name.charAt(0).toUpperCase() + field.name.slice(1);
    const names = [`get${capitalised}`];
    if (isBoolean(field.type)) names.push(`is${capitalised}`);
    return names;
  });
}

export function fluentGetters(sameType: SameType): ReaderIdiom {
  return fieldsReadBy(sameType, (field) => [field.name]);
}

/**
 * The fields of any visibility that a public getter of one of the names
 * returns: a getter of the field's staticness, whose return type is the
 * field's by `sameType`.
 */
function fieldsReadBy(
  sameType: SameType,
  namesOf: (field: FieldNode) => string[],
): ReaderIdiom {
  return (_type, members) => {
    const methods = new Map<string, MethodNode>();
    for (const member of members) {
      if (
        member.kind === 'method' &&
        member.methodKind === 'method' &&
        member.visibility === 'public' &&
        member.signature.parameters.length === 0
      ) {
        methods.set(member.name, member);
      }
    }
    return members.flatMap((member) => {
      if (
        member.kind !== 'field' ||
        member.fieldKind !== 'field' ||
        member.origin === 'generated' ||
        member.constantValue !== null
      ) {
        return [];
      }
      const getter = namesOf(member)
        .map((name) => methods.get(name))
        .find(
          (method) =>
            method !== undefined &&
            isStatic(method) === isStatic(member) &&
            sameType(method.signature.returnType, member.type),
        );
      return getter === undefined ? [] : [{ member, reader: getter }];
    });
  };
}

function isStatic(member: FieldNode | MethodNode): boolean {
  return member.modifiers.includes('static');
}

function isRecordComponent(node: DeclarationNode): boolean {
  return node.languageSpecific['java.isRecordComponent'] === true;
}

function isBoolean(ref: TypeRef): boolean {
  return (
    (ref.kind === 'primitive' && ref.name === 'boolean') ||
    (ref.kind === 'named' && ref.type === BOOLEAN_BOX)
  );
}
