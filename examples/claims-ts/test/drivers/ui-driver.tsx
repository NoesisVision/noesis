import { render } from '@testing-library/react';
import type { DecisionOutcome } from '#backend/core/requests/domain/decision.ts';
import type { RequestStatus } from '#backend/core/requests/domain/leave-request.ts';
import type { LeaveKind } from '#backend/core/requests/domain/request-draft.ts';
import type { RequestView } from '#test/contract/leave-requests.ts';
import type { Outcome } from '#test/dsl/outcome.ts';
import { startWorld } from '#test/support/world.ts';
import { App } from '#ui/app.tsx';
import { createClient } from '#ui/client.ts';
import type { LeaveRequestsDriver } from './driver.ts';
import { LeaveRequestsPage } from './pages/leave-requests-page.ts';
import type { RowAction, ShownRequest } from './pages/request-row.ts';

const ANSWER: Record<DecisionOutcome, RowAction> = {
  accepted: 'Accept',
  rejected: 'Reject',
  returned: 'Return',
};

/** What the driver answers when the page offers no way to do the thing asked. */
const NOT_OFFERED: Outcome<never> = { ok: false, violations: [] };

/**
 * The contract at the page: each call signs in as the person and does what
 * they would do there, through the page object, then reads the answer off
 * the page. The driver knows the contract and the page object knows the
 * page (test/drivers/pages); the page talks to a backend in this process.
 */
export function uiDriver(): LeaveRequestsDriver {
  const { app } = startWorld();
  const client = createClient((path, init) => app.request(path, init));
  const rendered = render(<App client={client} />);
  const page = new LeaveRequestsPage(rendered.container);

  /** How the page says the act just made ended. */
  function answer(): Outcome<RequestView> {
    const violations = page.refusal();
    if (violations !== null) return { ok: false, violations };

    const row = page.doneRequest();
    if (row === null) throw new Error('The page says neither done nor refused');
    return { ok: true, value: viewOf(row.read()) };
  }

  const listed = (shown: ShownRequest[] | null): Outcome<RequestView[]> =>
    shown === null ? NOT_OFFERED : { ok: true, value: shown.map(viewOf) };

  return {
    async file(as, period) {
      await page.signInAs(as.id.value);
      const form = page.requestForm();
      if (form === null || form.isCorrection()) return NOT_OFFERED;
      form.fill(period);
      await form.send();
      return answer();
    },

    async takeOnDemand(as, period) {
      await page.signInAs(as.id.value);
      const form = page.requestForm();
      if (form === null || !form.offersOnDemand()) return NOT_OFFERED;
      form.fill(period);
      await form.takeOnDemand();
      return answer();
    },

    async decide(as, id, decision) {
      await page.signInAs(as.id.value);
      const row = page.request(id);
      const action = ANSWER[decision.outcome];
      if (row === null || !row.offers(action)) return NOT_OFFERED;
      if (decision.note !== undefined) row.writeNote(decision.note);
      await row.press(action);
      return answer();
    },

    async withdraw(as, id) {
      await page.signInAs(as.id.value);
      const row = page.request(id);
      if (row === null || !row.offers('Withdraw')) return NOT_OFFERED;
      await row.press('Withdraw');
      return answer();
    },

    async resubmit(as, id, period) {
      await page.signInAs(as.id.value);
      const row = page.request(id);
      if (row === null || !row.offers('Correct')) return NOT_OFFERED;
      await row.press('Correct');
      const form = page.requestForm();
      if (form === null || !form.isCorrection()) return NOT_OFFERED;
      form.fill(period);
      await form.send();
      return answer();
    },

    async cancel(as, id) {
      await page.signInAs(as.id.value);
      const row = page.request(id);
      if (row === null || !row.offers('Cancel')) return NOT_OFFERED;
      await row.press('Cancel');
      return answer();
    },

    async ownRequests(as) {
      await page.signInAs(as.id.value);
      return listed(page.myRequests());
    },

    async allRequests(as) {
      await page.signInAs(as.id.value);
      return listed(page.allRequests());
    },

    async allowance(as) {
      await page.signInAs(as.id.value);
      const shown = page.allowance();
      return shown === null ? NOT_OFFERED : { ok: true, value: shown };
    },

    close() {
      rendered.unmount();
    },
  };
}

function viewOf(shown: ShownRequest): RequestView {
  return {
    ...shown,
    kind: shown.kind as LeaveKind,
    status: shown.status as RequestStatus,
  };
}
