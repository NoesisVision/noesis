/** A draft the rules block; `violations` are the codes of the rules it broke. */
export class InvalidRequestError extends Error {
  readonly violations: readonly string[];

  constructor(violations: readonly string[]) {
    super(`The request breaks: ${violations.join(', ')}`);
    this.name = 'InvalidRequestError';
    this.violations = violations;
  }
}

/** The act does not fit the state the request is in, or the days another request holds. */
export class ConflictError extends Error {
  readonly reason: string;

  constructor(reason: string) {
    super(`Conflict: ${reason}`);
    this.name = 'ConflictError';
    this.reason = reason;
  }
}

export class ForbiddenError extends Error {
  constructor(what: string) {
    super(`Not allowed: ${what}`);
    this.name = 'ForbiddenError';
  }
}

export class NotFoundError extends Error {
  constructor(what: string, id: string) {
    super(`No ${what} ${id}`);
    this.name = 'NotFoundError';
  }
}

export class UnauthenticatedError extends Error {
  constructor() {
    super('Nobody is signed in');
    this.name = 'UnauthenticatedError';
  }
}
