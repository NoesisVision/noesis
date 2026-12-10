import type { SourceLocation } from '#backend/app/system-model/system-model';
import type {
  DeclarationNode,
  SourceSpan,
} from '../../code-parsers/code-model';
import { byCodeUnit } from './ordering';

export function locationOrUnknown(node: DeclarationNode): SourceLocation {
  return locationOrNull(node) ?? { path: '', startLine: null, endLine: null };
}

export function locationOrNull(node: DeclarationNode): SourceLocation | null {
  const [first] = node.locations;
  return first === undefined ? null : toSourceLocation(first);
}

export function toSourceLocation(span: SourceSpan): SourceLocation {
  const startLine = span.startLine >= 1 ? span.startLine : null;
  const endLine =
    span.endLine >= 1 && span.endLine >= (startLine ?? 1) ? span.endLine : null;
  return { path: span.file, startLine, endLine };
}

const UNKNOWN_PATH = '';
const REPOSITORY_ROOT = '.';

/** The directory of an artifact: '.' when it is the repository root, as a path above a file there is; unknown without one. */
export function artifactLocation(rootDirectory: string | null): SourceLocation {
  const path =
    rootDirectory === null
      ? UNKNOWN_PATH
      : rootDirectory === ''
        ? REPOSITORY_ROOT
        : rootDirectory;
  return { path, startLine: null, endLine: null };
}

export function byLocationThenName(
  a: DeclarationNode,
  b: DeclarationNode,
): number {
  const [la] = a.locations;
  const [lb] = b.locations;
  if (la !== undefined && lb !== undefined) {
    if (la.file !== lb.file) return byCodeUnit(la.file, lb.file);
    if (la.startLine !== lb.startLine) return la.startLine - lb.startLine;
  }
  return byCodeUnit(a.name, b.name);
}
