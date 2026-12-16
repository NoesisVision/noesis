import type { CallToolResult } from '@modelcontextprotocol/server';

export function failure(...paragraphs: string[]): CallToolResult {
  return {
    content: [{ type: 'text', text: paragraphs.join('\n\n') }],
    isError: true,
  };
}

export function success(
  summary: string,
  structuredContent: Record<string, unknown>,
): CallToolResult {
  return { content: [{ type: 'text', text: summary }], structuredContent };
}
