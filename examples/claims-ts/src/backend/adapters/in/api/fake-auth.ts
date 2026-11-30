import { createMiddleware } from 'hono/factory';
import type { PeopleDirectory } from '#backend/core/access/domain/people.ts';
import type { PrincipalVO } from '#backend/core/access/domain/principal.ts';
import { UnauthenticatedError } from '#backend/core/shared/domain/errors.ts';

export interface PrincipalEnv {
  Variables: { principal: PrincipalVO };
}

/** The header a request says who it comes from in. */
export const USER_HEADER = 'x-user';

/**
 * Signing in without an identity provider: a request names one of the
 * directory's people, and is taken at its word.
 */
export function fakeAuth(peopleRepo: PeopleDirectory) {
  return createMiddleware<PrincipalEnv>(async (c, next) => {
    const person = peopleRepo.find(c.req.header(USER_HEADER) ?? '');
    if (person === undefined) throw new UnauthenticatedError();
    c.set('principal', person.asPrincipal());
    await next();
  });
}
