export class TabPresence {
  private open = 0;
  private readonly idleMs: number;
  private readonly onIdle: () => void;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(idleMs: number, onIdle: () => void) {
    this.idleMs = idleMs;
    this.onIdle = onIdle;
    this.waitForTab();
  }

  opened(): () => void {
    this.open += 1;
    clearTimeout(this.timer);
    let closed = false;
    return () => {
      if (closed) return;
      closed = true;
      this.open -= 1;
      if (this.open === 0) this.waitForTab();
    };
  }

  stop(): void {
    clearTimeout(this.timer);
  }

  private waitForTab(): void {
    this.timer = setTimeout(this.onIdle, this.idleMs);
  }
}
