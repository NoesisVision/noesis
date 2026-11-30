import { z } from 'zod';

/**
 * The base of every command on a request already filed: which request, as
 * it comes in from outside, checked for shape alone. Each such command
 * extends it with what it adds. Who sends a command is no part of it: the
 * sign-in finds them, and the server adds them, as `principal`, to the
 * command it has parsed.
 */
export const ExistingRequestCommandSchema = z.object({
  id: z
    .uuid('Invalid request id')
    .describe("A leave request's id: a UUID the server minted when it was filed."),
});
