import { z } from 'zod';
import type { Handler } from '#backend/app/handler';
import type { SystemModelsReader } from '#backend/app/system-model/system-models.repository';
import type { ViewAgent, ViewAgentFailure, ViewAgentStep } from './view-agent';
import { type ViewAct, ViewDesk } from './view-desk';

export const AskViewAgent = z.strictObject({
  message: z.string().trim().min(1).max(4000),
  earlier: z
    .array(
      z.strictObject({ from: z.enum(['user', 'agent']), text: z.string() }),
    )
    .max(20),
  slices: z.array(
    z.strictObject({
      id: z.string(),
      kind: z.enum(['layer', 'deployable_unit', 'view']),
      name: z.string(),
      holds: z.array(z.string()),
    }),
  ),
  open: z.array(z.string()),
  allowsMany: z
    .boolean()
    .default(false)
    .describe('The user confirmed, with a click, drawing very many at once.'),
});
export type AskViewAgent = z.infer<typeof AskViewAgent>;

export type ViewAgentEvent =
  | ViewAgentStep
  | ViewAgentFailure
  | { kind: 'act'; act: ViewAct }
  | { kind: 'asks_many'; elements: number };

export type AskViewAgentHandler = Handler<
  AskViewAgent & { signal: AbortSignal },
  AsyncIterable<ViewAgentEvent>
>;

export function askViewAgentHandler(
  systemModels: SystemModelsReader,
  agent: ViewAgent,
): AskViewAgentHandler {
  return {
    async handle({ signal, ...question }) {
      const model = await systemModels.findNewest();
      if (model === null) return failing('no_system_model');
      const desk = new ViewDesk(model, question.slices, question.allowsMany);
      return answering(
        agent.answer({ ...question, tools: desk.tools, signal }),
        desk,
      );
    },
  };
}

async function* failing(
  reason: ViewAgentFailure['reason'],
): AsyncIterable<ViewAgentEvent> {
  yield { kind: 'failed', reason };
}

async function* answering(
  steps: AsyncIterable<ViewAgentStep | ViewAgentFailure>,
  desk: ViewDesk,
): AsyncIterable<ViewAgentEvent> {
  for await (const step of steps) {
    yield* doneBy(desk);
    yield step;
  }
  yield* doneBy(desk);
}

function* doneBy(desk: ViewDesk): Iterable<ViewAgentEvent> {
  for (const act of desk.takeActs()) yield { kind: 'act', act };
  const many = desk.takeAskedMany();
  if (many !== null) yield { kind: 'asks_many', elements: many };
}
