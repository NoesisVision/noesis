import { z } from 'zod';
import type { Handler } from '#backend/app/handler';

export const searchResultSchema = z.object({
  type: z.string(),
  id: z.string(),
  title: z.string(),
  subtitle: z.string().optional(),
  href: z.string().optional(),
});

type SearchResult = z.infer<typeof searchResultSchema>;

export type SearchProvider = (query: string) => Promise<SearchResult[]>;

export type SearchHandler = Handler<string, SearchResult[]>;

export function searchHandler(providers: SearchProvider[] = []): SearchHandler {
  return {
    async handle(query) {
      const trimmed = query.trim();
      if (trimmed === '' || providers.length === 0) return [];
      const batches = await Promise.all(providers.map((p) => p(trimmed)));
      return batches.flat();
    },
  };
}
