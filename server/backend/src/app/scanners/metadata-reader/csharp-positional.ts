import type {
  CodeModelFile,
  DeclarationNode,
  MethodNode,
  NodeId,
  Parameter,
} from '../code-parsers/code-model';
import type { ParameterMembers } from './vocabulary';

/**
 * A positional property of a record is written as a parameter of the primary
 * constructor, and an annotation written there stays on the parameter.
 */
export const csharpPositionalMembers: ParameterMembers = (file) => {
  const parameters = new Map<NodeId, Parameter>();
  for (const members of membersByTypeOf(file).values()) {
    const constructor = members.find(isPrimaryConstructor);
    if (constructor === undefined) continue;
    for (const member of members) {
      if (!isPositional(member)) continue;
      const parameter = constructor.signature.parameters.find(
        ({ name }) => name === member.name,
      );
      if (parameter !== undefined) parameters.set(member.id, parameter);
    }
  }
  return parameters;
};

function membersByTypeOf(file: CodeModelFile): Map<NodeId, DeclarationNode[]> {
  const nodes = new Map(file.nodes.map((node) => [node.id, node]));
  const members = new Map<NodeId, DeclarationNode[]>();
  for (const { kind, from, to } of file.edges) {
    const member = kind === 'CONTAINS' ? nodes.get(to) : undefined;
    if (member === undefined) continue;
    const ofType = members.get(from);
    if (ofType === undefined) members.set(from, [member]);
    else ofType.push(member);
  }
  return members;
}

function isPrimaryConstructor(node: DeclarationNode): node is MethodNode {
  return (
    node.kind === 'method' &&
    node.languageSpecific['csharp.primaryConstructor'] === true
  );
}

function isPositional(node: DeclarationNode): boolean {
  return (
    node.kind === 'property' &&
    node.languageSpecific['csharp.positional'] === true
  );
}
