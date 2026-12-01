import { type Context, Hono } from 'hono';
import type { PeopleDirectory } from '#backend/core/access/domain/people.ts';
import {
  CancelRequestCommandSchema,
  type CancelRequestHandler,
} from '#backend/core/requests/application/cancel-request.ts';
import {
  DecideRequestCommandSchema,
  type DecideRequestHandler,
} from '#backend/core/requests/application/decide-request.ts';
import {
  FileRequestCommandSchema,
  type FileRequestHandler,
} from '#backend/core/requests/application/file-request.ts';
import type { FindAllowanceHandler } from '#backend/core/requests/application/find-allowance.ts';
import type { ListAllRequestsHandler } from '#backend/core/requests/application/list-all-requests.ts';
import type { ListOwnRequestsHandler } from '#backend/core/requests/application/list-own-requests.ts';
import {
  ResubmitRequestCommandSchema,
  type ResubmitRequestHandler,
} from '#backend/core/requests/application/resubmit-request.ts';
import {
  TakeOnDemandCommandSchema,
  type TakeOnDemandHandler,
} from '#backend/core/requests/application/take-on-demand.ts';
import {
  WithdrawRequestCommandSchema,
  type WithdrawRequestHandler,
} from '#backend/core/requests/application/withdraw-request.ts';
import { answerError } from './error-body.ts';
import { fakeAuth, type PrincipalEnv } from './fake-auth.ts';

/**
 * What the HTTP surface is given: the use cases it hands requests to.
 * @noesis inAdapter Leave requests API
 */
export interface ApiDeps {
  peopleRepo: PeopleDirectory;
  fileRequest: FileRequestHandler;
  decideRequest: DecideRequestHandler;
  withdrawRequest: WithdrawRequestHandler;
  resubmitRequest: ResubmitRequestHandler;
  cancelRequest: CancelRequestHandler;
  takeOnDemand: TakeOnDemandHandler;
  listOwnRequests: ListOwnRequestsHandler;
  listAllRequests: ListAllRequestsHandler;
  findAllowance: FindAllowanceHandler;
}

/** A JSON body, read as an object; anything else is left for the schema to refuse. */
async function bodyOf(c: Context): Promise<object> {
  const body: unknown = await c.req.json();
  return typeof body === 'object' && body !== null ? body : {};
}

/**
 * Mounted at `/api`. A command's input is put together from the body and the
 * path, and its schema checks it; the signed-in principal is added after, and
 * the handler gets the whole command.
 */
export function createApi(deps: ApiDeps) {
  const {
    peopleRepo,
    fileRequest,
    decideRequest,
    withdrawRequest,
    resubmitRequest,
    cancelRequest,
    takeOnDemand,
    listOwnRequests,
    listAllRequests,
    findAllowance,
  } = deps;

  return (
    new Hono<PrincipalEnv>()
      .onError(answerError)
      // Who can sign in is no secret: the page needs it before anyone has.
      .get('/people', (c) =>
        c.json(peopleRepo.everyone().map((person) => person.snapshot())),
      )
      .use(fakeAuth(peopleRepo))
      .get('/requests/own', async (c) =>
        c.json(await listOwnRequests.handle({ principal: c.var.principal })),
      )
      .get('/requests', async (c) =>
        c.json(await listAllRequests.handle({ principal: c.var.principal })),
      )
      .get('/allowance', async (c) =>
        c.json(await findAllowance.handle({ principal: c.var.principal })),
      )
      .post('/requests', async (c) => {
        const input = FileRequestCommandSchema.parse(await c.req.json());
        return c.json(await fileRequest.handle({ ...input, principal: c.var.principal }), 201);
      })
      .post('/requests/on-demand', async (c) => {
        const input = TakeOnDemandCommandSchema.parse(await c.req.json());
        return c.json(await takeOnDemand.handle({ ...input, principal: c.var.principal }), 201);
      })
      .put('/requests/:id', async (c) => {
        const input = ResubmitRequestCommandSchema.parse({
          ...(await bodyOf(c)),
          id: c.req.param('id'),
        });
        return c.json(await resubmitRequest.handle({ ...input, principal: c.var.principal }));
      })
      .post('/requests/:id/decision', async (c) => {
        const input = DecideRequestCommandSchema.parse({
          ...(await bodyOf(c)),
          id: c.req.param('id'),
        });
        return c.json(await decideRequest.handle({ ...input, principal: c.var.principal }));
      })
      .post('/requests/:id/withdrawal', async (c) => {
        const input = WithdrawRequestCommandSchema.parse({
          id: c.req.param('id'),
        });
        return c.json(await withdrawRequest.handle({ ...input, principal: c.var.principal }));
      })
      .post('/requests/:id/cancellation', async (c) => {
        const input = CancelRequestCommandSchema.parse({
          id: c.req.param('id'),
        });
        return c.json(await cancelRequest.handle({ ...input, principal: c.var.principal }));
      })
  );
}
