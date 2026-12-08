import { expect } from 'bun:test';
import type { PersonAggregate } from '#backend/core/access/domain/person.ts';
import type { PrincipalVO } from '#backend/core/access/domain/principal.ts';
import { ForbiddenError } from '#backend/core/shared/domain/errors.ts';
import { Then, When } from '#test/dsl/block-steps.ts';
import { behavior, rule, scenario } from '#test/dsl/spec.ts';
import { anna, marta } from '#test/support/world.ts';

behavior<PersonAggregate>('asPrincipal', () => {
  rule.post('a principal is the person\'s id and role, nothing more', () => {
    scenario('carries Anna\'s id and her role', () => {
      const principal = When('Anna signs in', () => anna.asPrincipal());

      Then('it is her id, as an employee', () => {
        expect(principal.id.equals(anna.id)).toBe(true);
        expect(principal.role).toBe('employee');
      });
    });
  });
});

behavior<PrincipalVO>('ensureEmployee', () => {
  rule.validation('only an employee acts as one', () => {
    scenario('lets an employee through', () => {
      const check = When('Anna is checked as an employee', () => () =>
        anna.asPrincipal().ensureEmployee(),
      );

      Then('she passes', () => {
        expect(check).not.toThrow();
      });
    });

    scenario('refuses the employer', () => {
      const check = When('Marta is checked as an employee', () => () =>
        marta.asPrincipal().ensureEmployee(),
      );

      Then('it is forbidden', () => {
        expect(check).toThrow(ForbiddenError);
      });
    });
  });
});

behavior<PrincipalVO>('ensureEmployer', () => {
  rule.validation('only the employer acts as one', () => {
    scenario('refuses an employee', () => {
      const check = When('Anna is checked as the employer', () => () =>
        anna.asPrincipal().ensureEmployer(),
      );

      Then('it is forbidden', () => {
        expect(check).toThrow(ForbiddenError);
      });
    });
  });
});
