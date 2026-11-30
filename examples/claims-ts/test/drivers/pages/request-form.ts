import { fireEvent } from '@testing-library/react';
import { buttonIn, fieldIn, type Settle } from './page-elements.ts';

/** The form an employee asks for days off with, or corrects a request sent back. */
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
}
