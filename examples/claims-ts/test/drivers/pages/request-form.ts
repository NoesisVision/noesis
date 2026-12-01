import { fireEvent } from '@testing-library/react';
import { buttonIn, fieldIn, type Settle } from './page-elements.ts';

/** The form an employee asks for days off with, takes them on demand with, or corrects a request sent back. */
export class RequestForm {
  private readonly form: Element;
  private readonly settle: Settle;

  constructor(form: Element, settle: Settle) {
    this.form = form;
    this.settle = settle;
  }

  /** Whether the form sends a request again, instead of filing a new one. */
  isCorrection(): boolean {
    return buttonIn(this.form, 'Resubmit') !== undefined;
  }

  /** Whether the form lets its days be taken on demand: it does not while correcting. */
  offersOnDemand(): boolean {
    return buttonIn(this.form, 'Take on demand') !== undefined;
  }

  fill(days: { from: string; to: string }): void {
    fireEvent.change(fieldIn(this.form, 'from'), {
      target: { value: days.from },
    });
    fireEvent.change(fieldIn(this.form, 'to'), { target: { value: days.to } });
  }

  /** Presses the form's own button: File request, or Resubmit while correcting. */
  async send(): Promise<void> {
    const submit = this.form.querySelector('button[type="submit"]');
    if (submit === null) throw new Error('The form has no button to send it');
    fireEvent.click(submit);
    await this.settle();
  }

  /** Presses the button beside it, which takes the days with no request to decide. */
  async takeOnDemand(): Promise<void> {
    const button = buttonIn(this.form, 'Take on demand');
    if (button === undefined) {
      throw new Error('The form offers no leave on demand; ask offersOnDemand() first');
    }
    fireEvent.click(button);
    await this.settle();
  }
}
