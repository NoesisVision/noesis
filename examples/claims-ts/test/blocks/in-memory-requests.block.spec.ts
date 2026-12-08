import { expect } from 'bun:test';
import { InMemoryRequestsRepository } from '#backend/adapters/out/memory/in-memory-requests.ts';
import { PersonIdVO } from '#backend/core/access/domain/person.ts';
import { LeavePolicy } from '#backend/core/requests/domain/leave-policy.ts';
import { LeaveRequestAggregate } from '#backend/core/requests/domain/leave-request.ts';
import { DateRangeVO } from '#backend/core/shared/domain/date-range.ts';
import { RequestDraftVO } from '#backend/core/requests/domain/request-draft.ts';
import { RequestIdVO } from '#backend/core/requests/domain/request-id.ts';
import { NotFoundError } from '#backend/core/shared/domain/errors.ts';
import { Given, Then, When } from '#test/dsl/block-steps.ts';
import { behavior, rule, scenario } from '#test/dsl/spec.ts';
import { NOW } from '#test/support/world.ts';

const at = new Date(NOW);
const week = new RequestDraftVO(DateRangeVO.of('2026-03-09', '2026-03-13'));
const aRequest = () =>
  LeaveRequestAggregate.file(RequestIdVO.mint(), PersonIdVO.of('anna'), week, [], new LeavePolicy(), at);

behavior<InMemoryRequestsRepository>('save', () => {
  rule.post('what is stored is a copy', () => {
    scenario('keeps the request as it was saved', async () => {
      const { requestsRepo, request } = await Given('a saved request', async () => {
        const requestsRepo = new InMemoryRequestsRepository();
        const request = aRequest();
        await requestsRepo.save(request);
        return { requestsRepo, request };
      });

      const stored = await When('the caller withdraws its own copy, then reads it back', () => {
        request.withdraw(at);
        return requestsRepo.get(request.id);
      });

      Then('the stored one is still submitted', () => {
        expect(stored?.status).toBe('submitted');
      });
    });
  });

  rule.stateChange('a request saved again replaces the one before', () => {
    scenario('keeps one request per id', async () => {
      const { requestsRepo, request } = await Given('a saved request', async () => {
        const requestsRepo = new InMemoryRequestsRepository();
        const request = aRequest();
        await requestsRepo.save(request);
        return { requestsRepo, request };
      });

      await When('it is saved again, withdrawn', () => {
        request.withdraw(at);
        return requestsRepo.save(request);
      });

      await Then('there is one request, withdrawn', async () => {
        const all = await requestsRepo.listAll();
        expect(all.map((stored) => stored.status)).toEqual(['withdrawn']);
      });
    });
  });
});

behavior<InMemoryRequestsRepository>('getOwn', () => {
  rule.validation('someone else\'s request is as missing as one not there', () => {
    scenario('finds the employee\'s own request', async () => {
      const { requestsRepo, request } = await Given('a request Anna saved', async () => {
        const requestsRepo = new InMemoryRequestsRepository();
        const request = aRequest();
        await requestsRepo.save(request);
        return { requestsRepo, request };
      });

      const own = await When('Anna asks for it as her own', () =>
        requestsRepo.getOwn(request.id, PersonIdVO.of('anna')),
      );

      Then('it is hers', () => {
        expect(own.id.equals(request.id)).toBe(true);
      });
    });

    scenario('does not find it for anyone else', async () => {
      const { requestsRepo, request } = await Given('a request Anna saved', async () => {
        const requestsRepo = new InMemoryRequestsRepository();
        const request = aRequest();
        await requestsRepo.save(request);
        return { requestsRepo, request };
      });

      const found = When('Piotr asks for it as his own', () =>
        requestsRepo.getOwn(request.id, PersonIdVO.of('piotr')),
      );

      await Then('it is not found', async () => {
        await expect(found).rejects.toThrow(NotFoundError);
      });
    });
  });
});
