import type { DeclarationNode } from '../../code-parsers/code-model';
import type { BuildContext } from './build-context';

export function definitionOf(
  nodes: readonly DeclarationNode[],
  { code }: BuildContext,
): string | null {
  for (const node of nodes) {
    const text = code.definitionOf(node) ?? node.documentation;
    if (text !== null) return text;
  }
  return null;
}
