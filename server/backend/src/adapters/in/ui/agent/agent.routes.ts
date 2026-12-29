import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { z } from 'zod';
import { ChangeAgentSettings } from '#backend/app/agent/agent-settings';
import type { AgentSessionListener } from '#backend/app/agent/agent-transcript';
import {
  AnswerAgentQuestion,
  type AnswerAgentQuestionHandler,
} from '#backend/app/agent/answer-agent-question';
import type { ChangeAgentSettingsHandler } from '#backend/app/agent/change-agent-settings';
import {
  DecideAgentPermission,
  type DecideAgentPermissionHandler,
} from '#backend/app/agent/decide-agent-permission';
import type { FindAgentSessionHandler } from '#backend/app/agent/find-agent-session';
import type { FindAgentUsageHandler } from '#backend/app/agent/find-agent-usage';
import type { InterruptAgentHandler } from '#backend/app/agent/interrupt-agent';
import type { JoinAgentSessionHandler } from '#backend/app/agent/join-agent-session';
import {
  SendAgentMessage,
  type SendAgentMessageHandler,
} from '#backend/app/agent/send-agent-message';
import {
  UploadAgentFile,
  type UploadAgentFileHandler,
} from '#backend/app/agent/upload-agent-file';
import { jsonBody, workingFileLimit } from '../json-body';

export interface AgentDeps {
  findAgentSession: FindAgentSessionHandler;
  followAgentSession: (listener: AgentSessionListener) => () => void;
  sendAgentMessage: SendAgentMessageHandler;
  answerAgentQuestion: AnswerAgentQuestionHandler;
  decideAgentPermission: DecideAgentPermissionHandler;
  interruptAgent: InterruptAgentHandler;
  changeAgentSettings: ChangeAgentSettingsHandler;
  findAgentUsage: FindAgentUsageHandler;
  joinAgentSession: JoinAgentSessionHandler;
  uploadAgentFile: UploadAgentFileHandler;
}

export function createAgentApp(deps: AgentDeps) {
  const {
    findAgentSession,
    followAgentSession,
    sendAgentMessage,
    answerAgentQuestion,
    decideAgentPermission,
    interruptAgent,
    changeAgentSettings,
    findAgentUsage,
    joinAgentSession,
    uploadAgentFile,
  } = deps;

  return new Hono()
    .get('/', async (c) => {
      return c.json({ session: await findAgentSession.handle() });
    })

    .get('/events', (c) =>
      streamSSE(c, async (stream) => {
        const send = (session: unknown) =>
          stream
            .writeSSE({ event: 'session', data: JSON.stringify(session) })
            .catch(() => undefined);
        const unsubscribe = followAgentSession((session) => void send(session));
        await send(await findAgentSession.handle());
        const beat = setInterval(() => void stream.write(': beat\n\n'), 20_000);
        await new Promise<void>((resolve) => {
          stream.onAbort(() => {
            clearInterval(beat);
            unsubscribe();
            resolve();
          });
        });
      }),
    )

    .post(
      '/messages',
      workingFileLimit,
      jsonBody(SendAgentMessage),
      async (c) => {
        return c.json(
          { session: await sendAgentMessage.handle(c.req.valid('json')) },
          202,
        );
      },
    )

    .post('/answers', jsonBody(AnswerAgentQuestion), async (c) => {
      return c.json({
        session: await answerAgentQuestion.handle(c.req.valid('json')),
      });
    })

    .post('/decisions', jsonBody(DecideAgentPermission), async (c) => {
      return c.json({
        session: await decideAgentPermission.handle(c.req.valid('json')),
      });
    })

    .post('/interrupt', jsonBody(z.object({})), async (c) => {
      return c.json({ session: await interruptAgent.handle() });
    })

    .post('/settings', jsonBody(ChangeAgentSettings), async (c) => {
      return c.json({
        session: await changeAgentSettings.handle(c.req.valid('json')),
      });
    })

    .get('/usage', async (c) => {
      return c.json({ usage: await findAgentUsage.handle() });
    })

    .post('/join', jsonBody(z.object({})), async (c) => {
      return c.json({ session: await joinAgentSession.handle() });
    })

    .post('/files', workingFileLimit, jsonBody(UploadAgentFile), async (c) => {
      const attachment = await uploadAgentFile.handle(c.req.valid('json'));
      return c.json({ attachment }, 201);
    });
}
