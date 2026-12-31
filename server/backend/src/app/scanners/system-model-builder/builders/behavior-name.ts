import { ElementName } from '#backend/app/element-id';
import type {
  MethodNode,
  NodeId,
  TypeRef,
} from '../../code-parsers/code-model';
import { withOverridden } from '../code/code-index';
import { byCodeUnit } from '../shared/ordering';
import type { BuildContext } from './build-context';

export function behaviorNamesOf(
  methods: readonly MethodNode[],
  context: BuildContext,
): Map<MethodNode, ElementName> {
  const codeNames = new Map<MethodNode, ElementName>();
  const overloads = new Map<ElementName, number>();
  for (const method of methods) {
    const name = codeNameOf(method, context);
    codeNames.set(method, name);
    overloads.set(name, (overloads.get(name) ?? 0) + 1);
  }
  const wanted = new Map<MethodNode, ElementName>();
  for (const [method, codeName] of [...codeNames].sort(([a], [b]) =>
    byCodeUnit(a.id, b.id),
  )) {
    wanted.set(
      method,
      annotatedNameOf(method, context) ??
        ((overloads.get(codeName) ?? 0) > 1
          ? overloadNameOf(method, codeName, context)
          : codeName),
    );
  }
  const reserved = new Set(wanted.values());
  const taken = new Set<ElementName>();
  const names = new Map<MethodNode, ElementName>();
  for (const [method, name] of wanted) {
    const free = taken.has(name) ? numberedNameOf(name, reserved) : name;
    if (free !== name) {
      reserved.add(free);
      context.diagnostics.info(
        `${method.id}: another behavior of its block is named "${name}"; it is named "${free}"`,
        method,
      );
    }
    taken.add(free);
    names.set(method, free);
  }
  return names;
}

function numberedNameOf(
  name: ElementName,
  reserved: ReadonlySet<ElementName>,
): ElementName {
  for (let number = 2; ; number++) {
    const numbered = ElementName.parse(`${name} ${number}`);
    if (!reserved.has(numbered)) return numbered;
  }
}

function annotatedNameOf(
  method: MethodNode,
  context: BuildContext,
): ElementName | null {
  for (const declaration of withOverridden(context.code, method)) {
    const annotated =
      context.code.rolesOf(declaration, 'behavior')[0]?.name ?? null;
    if (annotated === null) continue;
    const parsed = ElementName.safeParse(annotated);
    if (parsed.success) return parsed.data;
    context.diagnostics.info(
      `${declaration.id}: the behavior name "${annotated}" is no element name; the code's name is used`,
      declaration,
    );
  }
  return null;
}

function codeNameOf(method: MethodNode, context: BuildContext): ElementName {
  const name = context.profile.memberName(method, (type) =>
    simpleNameOf(type, method, context),
  );
  const parsed = ElementName.safeParse(name);
  return parsed.success ? parsed.data : ElementName.parse(method.name);
}

function overloadNameOf(
  method: MethodNode,
  codeName: ElementName,
  context: BuildContext,
): ElementName {
  const types = method.signature.parameters.map(({ type }) =>
    simpleNameOf(type, method, context),
  );
  const overload = `${codeName}(${types.join(', ')})`;
  const name = ElementName.safeParse(overload);
  if (name.success) return name.data;
  context.diagnostics.info(
    `${method.id}: the overload name "${overload}" is no element name; the method's name is used`,
    method,
  );
  return codeName;
}

function simpleNameOf(
  ref: TypeRef,
  method: MethodNode,
  context: BuildContext,
): string {
  const simple = (inner: TypeRef) => simpleNameOf(inner, method, context);
  const nullable = 'nullable' in ref && ref.nullable ? '?' : '';
  switch (ref.kind) {
    case 'named': {
      const name = typeNameOf(ref.type, method, context);
      return ref.typeArguments.length === 0
        ? `${name}${nullable}`
        : `${name}<${ref.typeArguments.map(simple).join(', ')}>${nullable}`;
    }
    case 'primitive':
      return `${ref.name}${nullable}`;
    case 'typeParameter':
      return `${typeParameterNameOf(ref, method, context)}${nullable}`;
    case 'array':
      return `${simple(ref.element)}[${','.repeat(ref.rank - 1)}]${nullable}`;
    case 'tuple':
      return `(${ref.elements.map(({ type }) => simple(type)).join(', ')})`;
    case 'pointer':
      return `${simple(ref.pointee)}*`;
    case 'function':
      return `(${ref.signature.parameters.map(({ type }) => simple(type)).join(', ')}) => ${simple(ref.signature.returnType)}`;
    case 'union':
      return ref.members.map(simple).join(' or ');
    case 'intersection':
      return ref.members.map(simple).join(' and ');
    case 'structural':
      return `{ ${ref.members.map(({ name }) => name).join(', ')} }`;
    case 'unresolved':
    case 'other':
    case 'literal':
      return simpleTextOf(ref.text);
    case 'dynamic':
    case 'void':
      return ref.kind;
  }
}

function typeNameOf(
  id: NodeId,
  method: MethodNode,
  context: BuildContext,
): string {
  const known =
    context.code.resolve(id, method)?.name ??
    context.code.stubOf(id, method)?.name;
  return (
    known ?? lastSegmentOf(id.slice(id.indexOf(':') + 1)).replace(/`\d+$/, '')
  );
}

function typeParameterNameOf(
  ref: Extract<TypeRef, { kind: 'typeParameter' }>,
  method: MethodNode,
  context: BuildContext,
): string {
  const owner = context.code.resolve(ref.owner, method);
  const parameter =
    owner?.kind === 'type' || owner?.kind === 'method'
      ? owner.typeParameters.find(({ ordinal }) => ordinal === ref.ordinal)
      : undefined;
  return parameter?.name ?? `T${ref.ordinal + 1}`;
}

function simpleTextOf(text: string): string {
  const open = text.indexOf('<');
  const close = text.lastIndexOf('>');
  if (open < 0 || close < open) return lastSegmentOf(text);
  const typeArguments = splitTopLevel(text.slice(open + 1, close));
  return `${lastSegmentOf(text.slice(0, open))}<${typeArguments.map(simpleTextOf).join(', ')}>${text.slice(close + 1).trim()}`;
}

function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let at = 0; at < text.length; at++) {
    const character = text.charAt(at);
    if (character === '<') depth++;
    else if (character === '>') depth--;
    else if (character === ',' && depth === 0) {
      parts.push(text.slice(start, at).trim());
      start = at + 1;
    }
  }
  parts.push(text.slice(start).trim());
  return parts;
}

function lastSegmentOf(text: string): string {
  return text.split(/[.+|]/).at(-1)?.trim() ?? text;
}
