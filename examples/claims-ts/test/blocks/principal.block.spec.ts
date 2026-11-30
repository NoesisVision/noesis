import { describe, expect, it } from 'bun:test';
import { ForbiddenError } from '#backend/core/shared/domain/errors.ts';
import { Then, When } from '#test/support/spec-steps.ts';
import { anna, marta } from '#test/support/world.ts';

describe('PersonAggregate.asPrincipal', () => {
  describe('post: a principal is the person\'s id and role, nothing more', () => {
    it('carries Anna\'s id and her role', () => {
      const principal = When('Anna signs in', () => anna.asPrincipal());

      Then('it is her id, as an employee', () => {
        expect(principal.id.equals(anna.id)).toBe(true);
        expect(principal.role).toBe('employee');
      });
    });
  });
});

describe('PrincipalVO.ensureEmployee', () => {
  describe('validation: only an employee acts as one', () => {
    it('lets an employee through', () => {
      const check = When('Anna is checked as an employee', () => () =>
        anna.asPrincipal().ensureEmployee(),
      );

      Then('she passes', () => {
        expect(check).not.toThrow();
      });
    });

    it('refuses the employer', () => {
      const check = When('Marta is checked as an employee', () => () =>
        marta.asPrincipal().ensureEmployee(),
      );

      Then('it is forbidden', () => {
        expect(check).toThrow(ForbiddenError);
      });
    });
  });
});

describe('PrincipalVO.ensureEmployer', () => {
  describe('validation: only the employer acts as one', () => {
    it('refuses an employee', () => {
      const check = When('Anna is checked as the employer', () => () =>
        anna.asPrincipal().ensureEmployer(),
      );

      Then('it is forbidden', () => {
        expect(check).toThrow(ForbiddenError);
      });
    });
  });
});
