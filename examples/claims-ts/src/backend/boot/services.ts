import { cancelRequestHandler } from '#backend/core/requests/application/cancel-request.ts';
import { decideRequestHandler } from '#backend/core/requests/application/decide-request.ts';
import { fileRequestHandler } from '#backend/core/requests/application/file-request.ts';
import { findAllowanceHandler } from '#backend/core/requests/application/find-allowance.ts';
import { listAllRequestsHandler } from '#backend/core/requests/application/list-all-requests.ts';
import { listOwnRequestsHandler } from '#backend/core/requests/application/list-own-requests.ts';
import { resubmitRequestHandler } from '#backend/core/requests/application/resubmit-request.ts';
import { takeOnDemandHandler } from '#backend/core/requests/application/take-on-demand.ts';
import { withdrawRequestHandler } from '#backend/core/requests/application/withdraw-request.ts';
import { LeavePolicy } from '#backend/core/requests/domain/leave-policy.ts';
import type { RequestsRepository } from '#backend/core/requests/domain/requests.repository.ts';
import type { Clock } from '#backend/core/shared/domain/clock.ts';

export interface Ports {
  requestsRepo: RequestsRepository;
  clock: Clock;
}

/** Every use case, wired to the ports it needs. */
export function createServices({ requestsRepo, clock }: Ports) {
  const policy = new LeavePolicy();
  return {
    fileRequest: fileRequestHandler(requestsRepo, clock, policy),
    decideRequest: decideRequestHandler(requestsRepo, clock),
    withdrawRequest: withdrawRequestHandler(requestsRepo, clock),
    resubmitRequest: resubmitRequestHandler(requestsRepo, clock, policy),
    cancelRequest: cancelRequestHandler(requestsRepo, clock),
    takeOnDemand: takeOnDemandHandler(requestsRepo, clock, policy),
    listOwnRequests: listOwnRequestsHandler(requestsRepo),
    listAllRequests: listAllRequestsHandler(requestsRepo),
    findAllowance: findAllowanceHandler(requestsRepo, clock),
  };
}

export type Services = ReturnType<typeof createServices>;
