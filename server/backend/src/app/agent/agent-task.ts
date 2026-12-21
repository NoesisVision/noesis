import { z } from 'zod';
import { ChangeId } from '#backend/app/changes/change-id';
import { DesignDocId } from '#backend/app/design-docs/design-doc-id';
import { ScannerStack } from '#backend/app/scanners/scanner-setup';

const DesignTask = z.object({
  kind: z.literal('design'),
  change: ChangeId,
  designDoc: DesignDocId.optional(),
});

const SetupTask = z.object({
  kind: z.literal('setup'),
  stack: ScannerStack,
});

export const AgentTask = z.discriminatedUnion('kind', [DesignTask, SetupTask]);
export type AgentTask = z.infer<typeof AgentTask>;

const CREATE_DESIGN_DOC_SKILL = '/noesis:create-design-doc';
const UPDATE_DESIGN_DOC_SKILL = '/noesis:update-design-doc';
const SETUP_SKILLS = {
  java: '/noesis:setup-java-scanner',
  dotnet: '/noesis:setup-dotnet-scanner',
} as const satisfies Record<ScannerStack, string>;

export function invocationOf(task: AgentTask): string {
  if (task.kind === 'setup') return SETUP_SKILLS[task.stack];
  return task.designDoc === undefined
    ? `${CREATE_DESIGN_DOC_SKILL} ${task.change} 1`
    : `${UPDATE_DESIGN_DOC_SKILL} ${task.change} ${task.designDoc}`;
}

function samePlace(a: AgentTask, b: AgentTask): boolean {
  if (a.kind === 'setup') return b.kind === 'setup' && a.stack === b.stack;
  if (b.kind === 'setup') return false;
  return a.change === b.change && a.designDoc === b.designDoc;
}

export function startsTask(
  task: AgentTask | undefined,
  last: AgentTask | null,
): boolean {
  if (task === undefined) return false;
  return last === null || !samePlace(task, last);
}

export function promptOf(
  text: string,
  attachments: readonly { name: string; path: string }[],
  task: AgentTask | undefined,
  starts: boolean,
): string {
  const lines: string[] = [];
  if (starts && task !== undefined) lines.push(invocationOf(task));
  lines.push(text);
  if (attachments.length > 0) {
    lines.push('', 'Attached files (read them by path):');
    for (const file of attachments) lines.push(`- ${file.name}: ${file.path}`);
  }
  return lines.join('\n');
}
