import { fireEvent } from '@testing-library/react';
import { buttonIn, fieldIn, type Settle } from './page-elements.ts';

/** A request as its row shows it. */
export interface ShownRequest {
  id: string;
  employee: string;
  kind: string;
  from: string;
  to: string;
  days: number;
  status: string;
  history: { type: string; by: string }[];
}

/** What a row may offer: the employer's answers, and the employee's own acts. */
export type RowAction =
  | 'Accept'
  | 'Reject'
  | 'Return'
  | 'Withdraw'
  | 'Correct'
  | 'Cancel';

/** One request in a table of the page, with the buttons the signed-in person is offered for it. */
export class RequestRow {
  private readonly row: HTMLElement;
  private readonly settle: Settle;

  constructor(row: HTMLElement, settle: Settle) {
    this.row = row;
    this.settle = settle;
  }

  read(): ShownRequest {
    const { requestId, employee, kind, from, to, days, status } =
      this.row.dataset;
    const events = this.row.querySelectorAll<HTMLElement>('li[data-event]');
    return {
      id: requestId ?? '',
      employee: employee ?? '',
      kind: kind ?? '',
      from: from ?? '',
      to: to ?? '',
      days: Number(days),
      status: status ?? '',
      history: [...events].map((event) => ({
        type: event.dataset.event ?? '',
        by: event.dataset.by ?? '',
      })),
    };
  }

  offers(action: RowAction): boolean {
    return buttonIn(this.row, action) !== undefined;
  }

  /** What the employer writes beside their answer. */
  writeNote(note: string): void {
    fireEvent.change(fieldIn(this.row, 'note'), { target: { value: note } });
  }

  async press(action: RowAction): Promise<void> {
    const button = buttonIn(this.row, action);
    if (button === undefined) {
      throw new Error(`The row offers no ${action}; ask offers() first`);
    }
    fireEvent.click(button);
    await this.settle();
  }
}
