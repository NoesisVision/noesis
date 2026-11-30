import { fireEvent, waitFor } from '@testing-library/react';
import { fieldIn } from './page-elements.ts';
import { RequestForm } from './request-form.ts';
import { RequestRow, type ShownRequest } from './request-row.ts';

export interface ShownAllowance {
  granted: number;
  taken: number;
  left: number;
}

/**
 * The one page of the application, as the person in front of it meets it:
 * who they are signed in as, the form, the tables, and what the page says
 * after an act. It knows where things are on the page and nothing of what a
 * spec expects of them.
 */
export class LeaveRequestsPage {
  private readonly root: HTMLElement;
  private readonly loaded: Promise<void>;

  /** `root` is the element the application is rendered into. */
  constructor(root: HTMLElement) {
    this.root = root;
    this.loaded = this.settled();
  }

  private readonly settled = (): Promise<void> =>
    waitFor(() => {
      if (this.root.querySelector('main')?.dataset.busy !== 'false') {
        throw new Error('The page is still busy');
      }
    });

  /** Chooses who is in front of the page, and waits for what they are shown. */
  async signInAs(personId: string): Promise<void> {
    await this.loaded;
    fireEvent.change(fieldIn(this.root, 'user'), {
      target: { value: personId },
    });
    await this.settled();
  }

  /** The request form; null for someone the page offers none. */
  requestForm(): RequestForm | null {
    const form = this.root.querySelector('form[aria-label="Request"]');
    return form === null ? null : new RequestForm(form, this.settled);
  }

  /** The row of that request, in whichever table shows it to the signed-in person. */
  request(id: string): RequestRow | null {
    const row = this.root.querySelector<HTMLElement>(
      `tr[data-request-id="${id}"]`,
    );
    return row === null ? null : new RequestRow(row, this.settled);
  }

  /** The employee's own requests, in the order shown; null when the page has no such table. */
  myRequests(): ShownRequest[] | null {
    return this.table('My requests');
  }

  /** Every request, as the employer is shown them; null when the page has no such table. */
  allRequests(): ShownRequest[] | null {
    return this.table('All requests');
  }

  allowance(): ShownAllowance | null {
    const shown = this.root.querySelector<HTMLElement>(
      'output[name="allowance"]',
    );
    if (shown === null) return null;
    return {
      granted: Number(shown.dataset.granted),
      taken: Number(shown.dataset.taken),
      left: Number(shown.dataset.left),
    };
  }

  /** The codes of the rules the page says the last act broke; null when it shows no refusal. */
  refusal(): string[] | null {
    const alert = this.root.querySelector('[role="alert"]');
    if (alert === null) return null;
    return [...alert.querySelectorAll('[data-violation]')].map(
      (item) => item.getAttribute('data-violation') ?? '',
    );
  }

  /** The request the page says the last act went through for; null when it does not say done. */
  doneRequest(): RequestRow | null {
    const id = this.root
      .querySelector('[role="status"]')
      ?.getAttribute('data-request-id');
    return id ? this.request(id) : null;
  }

  private table(label: string): ShownRequest[] | null {
    const table = this.root.querySelector(`table[aria-label="${label}"]`);
    if (table === null) return null;
    const rows = table.querySelectorAll<HTMLElement>('tr[data-request-id]');
    return [...rows].map((row) => new RequestRow(row, this.settled).read());
  }
}
