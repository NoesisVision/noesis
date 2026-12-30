import type { SystemModel } from '#backend/app/system-model/system-model';
import {
  type DesignChanges,
  DesignDocument,
  type DesignDocViolation,
} from './design-doc';
import type { DesignDocFieldAuthor } from './design-doc-field';

type DesignSubject = 'design document' | 'design buffer';

export class InvalidDesignDocError extends Error {
  readonly violations: DesignDocViolation[];

  constructor(
    violations: DesignDocViolation[],
    subject: DesignSubject = 'design document',
  ) {
    super(
      `The ${subject} breaks its rules:\n${violations
        .map(({ path, reason }) => `- ${path}: ${reason}`)
        .join('\n')}`,
    );
    this.name = 'InvalidDesignDocError';
    this.violations = violations;
  }
}

export function assertDesignDocFollowsRules(
  design: DesignChanges,
  writer: DesignDocFieldAuthor,
  systemModel: SystemModel | null,
  before?: DesignChanges,
  subject?: DesignSubject,
): void {
  const known = systemModel ?? undefined;
  const violations =
    writer === 'agent'
      ? DesignDocument.validateAgentGenerated(design, known, before)
      : DesignDocument.validateHumanEdited(design, known);
  if (violations.length > 0)
    throw new InvalidDesignDocError(violations, subject);
}
