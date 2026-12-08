import { expect } from 'bun:test';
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
import { Given, Then, When } from '#test/dsl/block-steps.ts';
import { behavior, rule, scenario } from '#test/dsl/spec.ts';
import { NOW, TODAY } from '#test/support/world.ts';

const anna = PersonIdVO.of('anna');
const marta = PersonIdVO.of('marta');
const at = new Date(NOW);
const policy = new LeavePolicy();
const draft = (from: string, to: string) =>
  new RequestDraftVO(DateRangeVO.of(from, to));

const filed = (from: string, to: string) =>
  LeaveRequestAggregate.file(RequestIdVO.mint(), anna, draft(from, to), [], policy, at);

behavior<LeavePolicy>('admit', () => {
  rule.validation('a draft fits in what the other requests leave of the year', () => {
    scenario('refuses a week when four days are left', () => {
      const others = Given('Anna holds 22 days of 2026', () => [
        filed('2026-04-01', '2026-04-30'),
      ]);

      const admitted = When('she asks for a working week', () => () =>
        policy.admit(draft('2026-03-09', '2026-03-13'), others, TODAY),
      );

      Then('it exceeds the allowance', () => {
        expect(admitted).toThrow(new InvalidRequestError(['allowance_exceeded']));
      });
    });
  });

  rule.validation('a draft shares no day with a request holding its days', () => {
    scenario('refuses days a waiting request holds', () => {
      const others = Given('a week Anna has filed', () => [
        filed('2026-03-09', '2026-03-13'),
      ]);

      const admitted = When('she asks for days overlapping it', () => () =>
        policy.admit(draft('2026-03-13', '2026-03-17'), others, TODAY),
      );

      Then('it is a conflict', () => {
        expect(admitted).toThrow(ConflictError);
      });
    });

    scenario('lets through days a rejected request no longer holds', () => {
      const others = Given('a week of Anna’s that was rejected', () => {
        const rejected = filed('2026-03-09', '2026-03-13');
        rejected.decide(DecisionVO.of('rejected'), marta, at);
        return [rejected];
      });

      const days = When('she asks for the same week again', () =>
        policy.admit(draft('2026-03-09', '2026-03-13'), others, TODAY),
      );

      Then('its five working days are admitted', () => {
        expect(days).toBe(5);
      });
    });
  });

  rule.validation('leave on demand fits in what is left of the year’s four days', () => {
    scenario('refuses two days when three were taken on demand before', () => {
      const others = Given('three days Anna took on demand on 2 March', () => [
        LeaveRequestAggregate.takeOnDemand(
          RequestIdVO.mint(),
          anna,
          new RequestDraftVO(DateRangeVO.of('2026-03-02', '2026-03-04'), 'on_demand'),
          [],
          policy,
          at,
        ),
      ]);

      const admitted = When('she takes two more on Monday 9 March', () => () =>
        policy.admit(
          new RequestDraftVO(DateRangeVO.of('2026-03-09', '2026-03-10'), 'on_demand'),
          others,
          '2026-03-09',
        ),
      );

      Then('it exceeds the days on demand', () => {
        expect(admitted).toThrow(new InvalidRequestError(['on_demand_exceeded']));
      });
    });
  });
});
