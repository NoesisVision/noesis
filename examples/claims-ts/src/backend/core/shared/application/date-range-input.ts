import { z } from 'zod';

/** A range of whole days as it comes in from outside: two ISO days. */
export const DateRangeInputSchema = z.object({
  from: z.iso.date().describe('The first day, `YYYY-MM-DD`.'),
  to: z.iso.date().describe('The last day, `YYYY-MM-DD`, counted too.'),
});
export type DateRangeInput = z.infer<typeof DateRangeInputSchema>;
