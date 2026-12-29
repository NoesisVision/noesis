import { z } from 'zod';
import { ChangeId } from '#backend/app/changes/change-id';
import { DesignDocId } from '#backend/app/design-docs/design-doc-id';
import { ScannerStack } from '#backend/app/scanners/scanner-setup';
import { DesignDocShelf } from '#backend/app/views/views';

const DesignTask = z.object({
  kind: z.literal('design'),
  change: ChangeId,
  designDoc: DesignDocId.optional(),
});

const SetupTask = z.object({
  kind: z.literal('setup'),
  stack: ScannerStack,
});

const ViewsTask = z.object({
  kind: z.literal('views'),
  shelf: z.union([z.literal('system-model'), DesignDocShelf]),
  open: z
    .object({ id: z.string(), name: z.string() })
    .nullable()
    .describe('The view open in the page; null when the whole model is.'),
});

export const AgentTask = z.discriminatedUnion('kind', [
  DesignTask,
  SetupTask,
  ViewsTask,
]);
export type AgentTask = z.infer<typeof AgentTask>;

const CREATE_DESIGN_DOC_SKILL = '/noesis:create-design-doc';
const UPDATE_DESIGN_DOC_SKILL = '/noesis:update-design-doc';
const MAKE_VIEWS_SKILL = '/noesis:make-views';
const SETUP_SKILLS = {
  java: '/noesis:setup-java-scanner',
  dotnet: '/noesis:setup-dotnet-scanner',
} as const satisfies Record<ScannerStack, string>;

export function invocationOf(task: AgentTask): string {
  if (task.kind === 'setup') return SETUP_SKILLS[task.stack];
  if (task.kind === 'views')
    return task.shelf === 'system-model'
      ? `${MAKE_VIEWS_SKILL} system-model`
      : `${MAKE_VIEWS_SKILL} ${task.shelf.changeId} ${task.shelf.docId}`;
  return task.designDoc === undefined
    ? `${CREATE_DESIGN_DOC_SKILL} ${task.change} 1`
    : `${UPDATE_DESIGN_DOC_SKILL} ${task.change} ${task.designDoc}`;
}

function samePlace(a: AgentTask, b: AgentTask): boolean {
  switch (a.kind) {
    case 'setup':
      return b.kind === 'setup' && a.stack === b.stack;
    case 'views':
      return b.kind === 'views' && sameShelf(a.shelf, b.shelf);
    case 'design':
      return (
        b.kind === 'design' &&
        a.change === b.change &&
        a.designDoc === b.designDoc
      );
  }
}

function sameShelf(
  a: z.infer<typeof ViewsTask>['shelf'],
  b: z.infer<typeof ViewsTask>['shelf'],
): boolean {
  if (a === 'system-model' || b === 'system-model') return a === b;
  return a.changeId === b.changeId && a.docId === b.docId;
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
  if (isCommand(text)) return text.trim();
  const lines: string[] = [];
  if (starts && task !== undefined) lines.push(invocationOf(task));
  if (task?.kind === 'views') lines.push(openViewLine(task.open));
  lines.push(text);
  if (attachments.length > 0) {
    lines.push('', 'Attached files (read them by path):');
    for (const file of attachments) lines.push(`- ${file.name}: ${file.path}`);
  }
  return lines.join('\n');
}

function openViewLine(open: z.infer<typeof ViewsTask>['open']): string {
  return open === null
    ? '(Open in the page: the whole model, no view.)'
    : `(Open in the page: the view "${open.name}", ${open.id}.)`;
}

const COMMAND = /^\/[a-z][\w-]*$/;

export function isCommand(text: string): boolean {
  return COMMAND.test(text.trim());
}
