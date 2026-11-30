import type { Context } from 'hono';
import { ZodError } from 'zod';
import {
  ConflictError,
  ForbiddenError,
  InvalidRequestError,
  NotFoundError,
  UnauthenticatedError,
} from '#backend/core/shared/domain/errors.ts';

/** The one place an error becomes a status and a body. */
export function answerError(error: Error, c: Context): Response {
  if (error instanceof InvalidRequestError) {
    return c.json({ error: 'invalid', violations: error.violations }, 422);
  }
  if (error instanceof ConflictError) {
    return c.json({ error: 'conflict', reason: error.reason }, 409);
  }
  if (error instanceof ForbiddenError) {
    return c.json({ error: 'forbidden' }, 403);
  }
  if (error instanceof NotFoundError) {
    return c.json({ error: 'not_found' }, 404);
  }
  if (error instanceof UnauthenticatedError) {
    return c.json({ error: 'unauthenticated' }, 401);
  }
  if (error instanceof ZodError || error instanceof SyntaxError) {
    return c.json({ error: 'malformed' }, 400);
  }
  console.error(error);
  return c.json({ error: 'internal' }, 500);
}
