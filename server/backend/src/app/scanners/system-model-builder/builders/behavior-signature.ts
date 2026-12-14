import type {
  MethodNode,
  NodeId,
  Signature,
  TypeNode,
  TypeRef,
} from '../../code-parsers/code-model';
import type { BuildContext } from './build-context';

/**
 * What a behavior takes and gives. Its method's own signature; or, for a
 * public static method of an application service that returns a delegate,
 * the signature of the delegate, whose parameters are the behavior's inputs
 * while the method's parameters are its dependencies. A delegate whose
 * signature the scan does not hold gives none. `excludedBy` is the node
 * whose exclusions of a parameter or of the return apply: the method, the
 * delegate of the scan, or none for a delegate the language knows by id.
 */
export type WorkSignature =
  | {
      readonly of: 'method' | 'delegate';
      readonly signature: Signature;
      readonly excludedBy: MethodNode | TypeNode | null;
    }
  | { readonly of: 'unknown' };

export function workSignatureOf(
  method: MethodNode,
  ofApplicationService: boolean,
  context: BuildContext,
): WorkSignature {
  const own: WorkSignature = {
    of: 'method',
    signature: method.signature,
    excludedBy: method,
  };
  const returned = method.signature.returnType;
  if (
    !ofApplicationService ||
    !method.modifiers.includes('static') ||
    returned.kind !== 'named'
  ) {
    return own;
  }
  const declared = context.code.resolve(returned.type, method);
  if (declared !== null) {
    return declared.kind === 'type' && declared.delegateSignature !== null
      ? {
          of: 'delegate',
          signature: substituted(
            declared.delegateSignature,
            declared.id,
            returned.typeArguments,
          ),
          excludedBy: declared,
        }
      : own;
  }
  const known = context.profile.knownDelegateSignature(
    returned.type,
    returned.typeArguments,
  );
  if (known !== null) {
    return { of: 'delegate', signature: known, excludedBy: null };
  }
  if (context.code.stubOf(returned.type, method)?.typeKind !== 'delegate') {
    return own;
  }
  context.diagnostics.info(
    `${method.id}: returns the delegate ${returned.type}, which is not in the scan; the behavior has no inputs or output`,
    method,
  );
  return { of: 'unknown' };
}

/** The signature of a generic delegate with the type arguments of its use put in. */
function substituted(
  signature: Signature,
  delegate: NodeId,
  typeArguments: readonly TypeRef[],
): Signature {
  const put = (ref: TypeRef): TypeRef =>
    substitutedRef(ref, delegate, typeArguments);
  return {
    ...signature,
    parameters: signature.parameters.map((parameter) => ({
      ...parameter,
      type: put(parameter.type),
    })),
    returnType: put(signature.returnType),
  };
}

function substitutedRef(
  ref: TypeRef,
  delegate: NodeId,
  typeArguments: readonly TypeRef[],
): TypeRef {
  const put = (inner: TypeRef): TypeRef =>
    substitutedRef(inner, delegate, typeArguments);
  switch (ref.kind) {
    case 'typeParameter': {
      const argument =
        ref.owner === delegate ? typeArguments[ref.ordinal] : undefined;
      if (argument === undefined) return ref;
      return ref.nullable && 'nullable' in argument
        ? { ...argument, nullable: true }
        : argument;
    }
    case 'named':
      return { ...ref, typeArguments: ref.typeArguments.map(put) };
    case 'array':
      return { ...ref, element: put(ref.element) };
    case 'tuple':
      return {
        ...ref,
        elements: ref.elements.map((element) => ({
          ...element,
          type: put(element.type),
        })),
      };
    default:
      return ref;
  }
}
