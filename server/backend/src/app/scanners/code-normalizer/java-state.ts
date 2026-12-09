import type {
  DeclarationNode,
  FieldNode,
  MethodNode,
  TypeRef,
} from '../code-parsers/code-model';
import { sameType, type StateIdiom } from './state-idiom';

const BOOLEAN_BOX = 'T:java.lang.Boolean';

export function recordComponents(): StateIdiom {
  return (_type, members) =>
    members.flatMap((member) => {
      if (!isRecordComponent(member) || member.kind !== 'field') return [];
      const accessor = members.find(
        (m): m is MethodNode =>
          m.kind === 'method' &&
          m.name === member.name &&
          m.signature.parameters.length === 0,
      );
      return [{ member, reader: accessor ?? null }];
    });
}

export function beanGetters(): StateIdiom {
  return fieldsExposedBy((field) => {
    const capitalised =
      field.name.charAt(0).toUpperCase() + field.name.slice(1);
    const names = [`get${capitalised}`];
    if (isBoolean(field.type)) names.push(`is${capitalised}`);
    return names;
  });
}

export function fluentGetters(): StateIdiom {
  return fieldsExposedBy((field) => [field.name]);
}

function fieldsExposedBy(namesOf: (field: FieldNode) => string[]): StateIdiom {
  return (_type, members) => {
    const methods = new Map<string, MethodNode>();
    for (const member of members) {
      if (
        member.kind === 'method' &&
        member.methodKind === 'method' &&
        member.visibility === 'public' &&
        !member.modifiers.includes('static') &&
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
        member.visibility === 'public' ||
        member.modifiers.includes('static') ||
        member.constantValue !== null
      ) {
        return [];
      }
      const getter = namesOf(member)
        .map((name) => methods.get(name))
        .find(
          (method) =>
            method !== undefined &&
            sameType(method.signature.returnType, member.type),
        );
      return getter === undefined ? [] : [{ member, reader: getter }];
    });
  };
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
