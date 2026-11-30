import { describe, expect, it } from 'bun:test';
import { PersonIdVO } from '#backend/core/access/domain/person.ts';
import { DecisionVO } from '#backend/core/requests/domain/decision.ts';
import { LeavePolicy } from '#backend/core/requests/domain/leave-policy.ts';
import { LeaveRequestAggregate } from '#backend/core/requests/domain/leave-request.ts';
import { DateRangeVO } from '#backend/core/shared/domain/date-range.ts';
import { RequestDraftVO } from '#backend/core/requests/domain/request-draft.ts';
import { RequestIdVO } from '#backend/core/requests/domain/request-id.ts';
import {
  ConflictError,
  InvalidRequestError,
} from '#backend/core/shared/domain/errors.ts';
import { Given, Then, When } from '#test/support/spec-steps.ts';
import { NOW } from '#test/support/world.ts';

const anna = PersonIdVO.of('anna');
const marta = PersonIdVO.of('marta');
const at = new Date(NOW);
const policy = new LeavePolicy();
const draft = (from: string, to: string) => new RequestDraftVO(DateRangeVO.of(from, to));
const week = draft('2026-03-09', '2026-03-13');

const filed = () => LeaveRequestAggregate.file(RequestIdVO.mint(), anna, week, [], policy, at);

const decided = (outcome: DecisionVO['outcome'], note?: string) => {
  const request = filed();
  request.decide(DecisionVO.of(outcome, note), marta, at);
  return request;
};

describe('LeaveRequestAggregate.file', () => {
  describe('post: a request starts its history with the filing', () => {
    it('records who filed it and when', () => {
      const request = When('Anna files a week', filed);

      Then('it is submitted, with the filing as its only event', () => {
        expect(request.snapshot()).toMatchObject({
          status: 'submitted',
          days: 5,
          history: [{ type: 'filed', by: 'anna', at: NOW }],
        });
      });
    });
  });

  describe('validation: a request is filed only as the policy lets it through', () => {
    it('refuses a week that overlaps a waiting request', () => {
      const others = Given('a week Anna has filed', () => [filed()]);

      const again = When('she files an overlapping week', () => () =>
        LeaveRequestAggregate.file(
          RequestIdVO.mint(),
          anna,
          draft('2026-03-13', '2026-03-17'),
          others,
          policy,
          at,
        ),
      );

      Then('it is a conflict', () => {
        expect(again).toThrow(ConflictError);
      });
    });
  });
});

describe('LeaveRequestAggregate.decide', () => {
  describe('state_change: only a submitted request is decided', () => {
    it('moves a submitted request to the outcome', () => {
      const request = Given('a submitted request', filed);

      When('it is rejected', () =>
        request.decide(DecisionVO.of('rejected'), marta, at),
      );

      Then('it is rejected', () => {
        expect(request.status).toBe('rejected');
      });
    });

    it('refuses a request already rejected', () => {
      const request = Given('a rejected request', () => decided('rejected'));

      const again = When('it is accepted', () => () =>
        request.decide(DecisionVO.of('accepted'), marta, at),
      );

      Then('it is a conflict', () => {
        expect(again).toThrow(ConflictError);
      });
    });
  });

  describe('validation: sending a request back says what to correct', () => {
    it('refuses a return without a note', () => {
      const returned = When('a request is returned with no note', () => () =>
        DecisionVO.of('returned'),
      );

      Then('it is invalid', () => {
        expect(returned).toThrow(InvalidRequestError);
      });
    });

    it('keeps the note with the return', () => {
      const request = Given('a submitted request', filed);

      When('it is returned with a note', () =>
        request.decide(DecisionVO.of('returned', 'Pick another week'), marta, at),
      );

      Then('the note is in its history', () => {
        expect(request.snapshot().history.at(-1)).toMatchObject({
          type: 'returned',
          by: 'marta',
          note: 'Pick another week',
        });
      });
    });
  });
});

describe('LeaveRequestAggregate.resubmit', () => {
  describe('state_change: a returned request is submitted again with its new days', () => {
    it('replaces the days and their count', () => {
      const request = Given('a returned request', () =>
        decided('returned', 'Pick another week'),
      );

      When('it is sent again for two days', () =>
        request.resubmit(draft('2026-03-16', '2026-03-17'), [request], policy, at),
      );

      Then('it is submitted for those two days', () => {
        expect(request.snapshot()).toMatchObject({
          status: 'submitted',
          period: { from: '2026-03-16', to: '2026-03-17' },
          days: 2,
        });
      });
    });
  });
});

describe('LeaveRequestAggregate.withdraw', () => {
  describe('state_change: a request not yet settled is withdrawn', () => {
    it('withdraws a returned request', () => {
      const request = Given('a returned request', () =>
        decided('returned', 'Pick another week'),
      );

      When('it is withdrawn', () => request.withdraw(at));

      Then('it is withdrawn', () => {
        expect(request.status).toBe('withdrawn');
      });
    });

    it('refuses an accepted request', () => {
      const request = Given('an accepted request', () => decided('accepted'));

      const withdrawn = When('it is withdrawn', () => () => request.withdraw(at));

      Then('it is a conflict', () => {
        expect(withdrawn).toThrow(ConflictError);
      });
    });
  });
});
